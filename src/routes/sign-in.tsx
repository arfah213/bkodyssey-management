import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from '../lib/zod'
import { Button, Field, InlineError, Logo, TextInput } from '../components/ui'
import { signIn } from '../lib/auth'
import { isUnreachable, UNREACHABLE_MESSAGE } from '../lib/reachability'
import { useDocumentTitle } from '../lib/useDocumentTitle'

const schema = z.object({
  email: z.email('Enter your email address'),
  password: z.string().min(1, 'Enter your password'),
})

export default function SignIn() {
  useDocumentTitle('Sign in')
  const [failure, setFailure] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  // On success the auth listener updates the session and the route gate redirects.
  const submit = handleSubmit(async (values) => {
    setFailure('')
    const { error } = await signIn(values)
    if (!error) return
    if (isUnreachable()) setFailure(UNREACHABLE_MESSAGE)
    else setFailure(error.code === 'invalid_credentials' ? 'Wrong email or password.' : 'Could not sign in. Check your connection and try again.')
  })

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 pb-[calc(32px+env(safe-area-inset-bottom))] pt-[calc(32px+env(safe-area-inset-top))]">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <Logo className="size-20" />
          <h1 className="m-0 text-title">Bkodyssey</h1>
          <p className="m-0 text-secondary text-muted">Maximizing your digital reach</p>
        </div>
        <form noValidate onSubmit={submit} className="flex flex-col gap-5">
          <Field label="Email" error={errors.email?.message}>
            <TextInput type="email" autoComplete="username" autoCapitalize="none" {...register('email')} />
          </Field>
          <Field label="Password" error={errors.password?.message}>
            <TextInput type="password" autoComplete="current-password" {...register('password')} />
          </Field>
          {failure && <InlineError message={failure} />}
          <Button type="submit" variant="primary" block loading={isSubmitting} className="mt-2">
            Sign in
          </Button>
        </form>
      </div>
    </main>
  )
}
