import { useEffect } from 'react'
import { useLocation, useParams } from 'react-router'
import { Grid, Main, Side } from '../components/layout/grid'
import { isBadId, Missing } from '../components/layout/missing'
import { Page } from '../components/layout/page'
import { ClientCard } from '../components/project/client-card'
import { ProductSection, ScheduleSection } from '../components/project/delivery'
import { ProjectHeader } from '../components/project/header'
import { NotesSection } from '../components/project/notes'
import { PaymentsSection } from '../components/project/payments'
import { RequirementSection } from '../components/project/requirement'
import { RevisionsSection } from '../components/project/revisions'
import { InvoicesSection } from '../components/project/invoices'
import { ScriptsSection } from '../components/project/scripts'
import { InlineError, SkeletonCard, SkeletonStats } from '../components/ui'
import { projectTitle } from '../lib/project-rules'
import { useClientProjects, useProject } from '../lib/queries/projects'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useIsLaptop } from '../lib/useMediaQuery'

export default function ProjectDetail() {
  const { id = '' } = useParams()
  const laptop = useIsLaptop()
  const project = useProject(id)
  const siblings = useClientProjects(project.data?.client_id)
  const p = project.data
  const title = p ? projectTitle(p, siblings.data ?? []) : 'Project'
  useDocumentTitle(title)
  const { hash } = useLocation()
  const shown = Boolean(p)
  useEffect(() => {
    if (shown && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [shown, hash])

  if (project.isPending) {
    return (
      <Page title="Project" backTo="/clients">
        <SkeletonStats />
        <Grid>
          <Main>
            <SkeletonCard />
            <SkeletonCard />
          </Main>
          <Side>
            <SkeletonCard />
          </Side>
        </Grid>
      </Page>
    )
  }
  if (!p) {
    return (
      <Page title="Project" backTo="/clients">
        {project.isError && !isBadId(project.error) ? (
          <InlineError message="Couldn't load this project." onRetry={() => project.refetch()} retrying={project.isFetching} />
        ) : (
          <Missing title="Project not found" text="This project doesn't exist. It may have been deleted." to="/clients" label="Back to clients" />
        )}
      </Page>
    )
  }

  const ads = <RequirementSection key={p.id} project={p} />
  const scripts = <ScriptsSection project={p} />
  const payments = <PaymentsSection project={p} />
  const product = <ProductSection project={p} />
  const schedule = <ScheduleSection project={p} />
  const revisions = (
    <div id="revisions" className="scroll-mt-4">
      <RevisionsSection project={p} />
    </div>
  )
  const notes = <NotesSection key={p.id} project={p} />
  const client = <ClientCard project={p} />
  const invoices = <InvoicesSection project={p} />

  return (
    <>
      <ProjectHeader project={p} title={title} />
      {laptop ? (
        <Grid>
          <Main>
            {ads}
            {scripts}
            {revisions}
            {notes}
          </Main>
          <Side>
            {payments}
            {invoices}
            {schedule}
            {product}
            {client}
          </Side>
        </Grid>
      ) : (
        <>
          {ads}
          {payments}
          {invoices}
          {schedule}
          {scripts}
          {revisions}
          {product}
          {notes}
          {client}
        </>
      )}
    </>
  )
}
