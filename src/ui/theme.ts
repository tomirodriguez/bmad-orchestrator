// Color constants matching status visual mapping from architecture

export const theme = {
	colors: {
		backlog: 'gray',
		readyForDev: 'white',
		inProgress: 'yellow',
		review: 'cyan',
		done: 'green',
		error: 'red',
	},
	symbols: {
		backlog: '○',
		readyForDev: '○',
		inProgress: '⟳',
		review: '◐',
		done: '✓',
		error: '✗',
	},
} as const
