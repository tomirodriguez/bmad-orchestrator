/**
 * Pipeline phases for story processing
 */
export type Phase = 'create-story' | 'dev-story' | 'code-review'

/**
 * Status values for stories in sprint
 */
export type StoryStatus =
  | 'backlog'
  | 'ready-for-dev'
  | 'in-progress'
  | 'review'
  | 'done'

/**
 * Story representation from sprint status
 */
export interface Story {
  key: string
  title: string
  epicNumber: number
  storyNumber: number
  status: StoryStatus
}

/**
 * Configuration for pipeline execution
 */
export interface PipelineConfig {
  epicNumber: number
  verbose: boolean
  onError: 'abort' | 'retry' | 'skip'
  fromStory?: string
  withEpicPrep?: boolean
}
