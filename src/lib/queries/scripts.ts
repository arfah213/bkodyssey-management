import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Database } from '../database.types'
import { randomId, scriptContentType, scriptPath } from '../files'
import { supabase } from '../supabase'
import { keys, must } from './base'

export type Script = Database['public']['Tables']['scripts']['Row']
type ScriptValues = { body: string | null; sent_on: string | null; notes: string | null }

export function useScripts(projectId: string) {
  return useQuery({
    queryKey: keys.scripts(projectId),
    queryFn: async () => (await must(supabase.from('scripts').select('*').eq('project_id', projectId).order('version', { ascending: false }))) ?? [],
  })
}

/** XHR rather than supabase-js, which cannot report upload progress. */
async function upload(path: string, file: File, onProgress: (percent: number) => void) {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw new Error('Signed out')
  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/scripts/${path}`)
    request.setRequestHeader('authorization', `Bearer ${data.session.access_token}`)
    request.setRequestHeader('apikey', import.meta.env.VITE_SUPABASE_ANON_KEY!)
    request.setRequestHeader('content-type', scriptContentType(file.name)!)
    request.upload.onprogress = (e) => e.lengthComputable && onProgress((e.loaded / e.total) * 100)
    request.onload = () => (request.status < 300 ? resolve() : reject(new Error(request.responseText)))
    request.onerror = () => reject(new Error('Upload failed'))
    request.send(file)
  })
}

type SaveInput = {
  script?: Script
  values: ScriptValues
  /** A new file, `null` to remove the current one, or undefined to keep it. */
  file?: File | null
  onProgress: (percent: number) => void
}

export function useSaveScript(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: "Couldn't save the script." },
    mutationFn: async ({ script, values, file, onProgress }: SaveInput) => {
      let fileColumns: { file_path: string | null; file_name: string | null } | undefined
      if (file) {
        const { data } = await supabase.auth.getSession()
        const path = scriptPath(data.session!.user.id, projectId, randomId(), file.name)
        await upload(path, file, onProgress)
        fileColumns = { file_path: path, file_name: file.name }
      } else if (file === null) {
        fileColumns = { file_path: null, file_name: null }
      }
      try {
        const row = { ...values, ...fileColumns }
        await must(
          script
            ? supabase.from('scripts').update(row).eq('id', script.id).select('id').single()
            : supabase.from('scripts').insert({ ...row, project_id: projectId }).select('id').single(),
        )
      } catch (error) {
        // Don't leave a file behind that no row points at.
        if (fileColumns?.file_path) await supabase.storage.from('scripts').remove([fileColumns.file_path])
        throw error
      }
      // The old file goes only after the row no longer points at it.
      if (fileColumns && script?.file_path) await supabase.storage.from('scripts').remove([script.file_path])
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.scripts(projectId) }),
  })
}

export function useDeleteScript(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: "Couldn't delete the script." },
    mutationFn: async (script: Script) => {
      if (script.file_path) await must(supabase.storage.from('scripts').remove([script.file_path]))
      await must(supabase.from('scripts').delete().eq('id', script.id))
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.scripts(projectId) }),
  })
}

export function useOpenScriptFile() {
  return useMutation({
    meta: { failure: "Couldn't open the file." },
    mutationFn: async ({ path, tab }: { path: string; tab: Window | null }) => {
      try {
        const data = await must(supabase.storage.from('scripts').createSignedUrl(path, 60))
        if (tab) tab.location.href = data!.signedUrl
        else window.location.href = data!.signedUrl
      } catch (error) {
        tab?.close()
        throw error
      }
    },
  })
}

/** Safari only allows a new tab opened straight from the tap, so open it before asking for the URL. */
export function openBlankTab() {
  const tab = window.open('', '_blank')
  if (tab) tab.opener = null
  return tab
}
