import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { FolderKanban, Plus, Search } from 'lucide-react'
import { listProjects } from '../../services/projects.service'
import { PageHeader } from '../../components/PageHeader'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { ProjectCard } from '../../components/projects/ProjectCard'
import { EmptyState, PageLoader } from '../../components/ui/empty-state'
import { cn } from '../../lib/utils'
import type { ProjectStatus } from '../../types'

const filters: Array<{ value: ProjectStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All projects' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'UNDER_REVIEW', label: 'Under review' },
  { value: 'PLANNING', label: 'Planning' },
  { value: 'COMPLETED', label: 'Completed' },
]

export function ProjectsListPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ProjectStatus | 'ALL'>('ALL')
  const { data: projects = [], isLoading, error } = useQuery({ queryKey: ['projects'], queryFn: () => listProjects() })

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return projects.filter((project) => {
      const matchesStatus = status === 'ALL' || project.status === status
      const matchesSearch =
        !query ||
        project.title.toLowerCase().includes(query) ||
        project.description.toLowerCase().includes(query) ||
        project.groupName?.toLowerCase().includes(query)
      return matchesStatus && matchesSearch
    })
  }, [projects, search, status])

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Projects"
        // description="Browse your groups, track progress and open a project workspace."
        actions={
          <Button onClick={() => navigate('/projects/new')}>
            <Plus className="h-4 w-4" />
            New project
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search projects or groups…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {filters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setStatus(filter.value)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-xs font-medium transition',
                status === filter.value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground',
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : error ? (
        <EmptyState
          title="Could not load projects"
          description="The API is unavailable. Use demo mode from the login screen to explore the interface."
          icon={<FolderKanban className="h-6 w-6" />}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No projects found"
          description={projects.length === 0 ? 'Create your first project to get started.' : 'Try a different search or filter.'}
          icon={<FolderKanban className="h-6 w-6" />}
          action={
            <Button onClick={() => navigate('/projects/new')} variant="outline">
              <Plus className="h-4 w-4" />
              Create project
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </div>
  )
}
