import {
	NodeConnectionTypes,
	type INodeProperties,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';

// Declarative node: each operation maps straight onto an API v1 endpoint.
const list = (url: string, extra: Record<string, string> = {}) => ({
	request: { method: 'GET' as const, url, qs: { limit: '={{$parameter.limit}}', ...extra } },
	output: { postReceive: [{ type: 'rootProperty' as const, properties: { property: 'data' } }] },
});

const show = (resource: string, operation: string, more: Record<string, string[]> = {}) => ({
	show: { resource: [resource], operation: [operation], ...more },
});

const limit = (resource: string): INodeProperties => ({
	displayName: 'Limit',
	name: 'limit',
	type: 'number',
	default: 50,
	typeOptions: { minValue: 1, maxValue: 500 },
	description: 'Max number of results to return',
	displayOptions: show(resource, 'getMany'),
});

const operation = (
	resource: string,
	def: string,
	options: INodeProperties['options'],
): INodeProperties => ({
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	default: def,
	displayOptions: { show: { resource: [resource] } },
	options,
});

const splitList = (field: string) =>
	`={{$parameter.additionalFields.${field} ? $parameter.additionalFields.${field}.split(',').map(s => s.trim()).filter(Boolean) : []}}`;

export class QuickSop implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Quick SOP',
		name: 'quickSop',
		icon: { light: 'file:../../icons/quicksop.svg', dark: 'file:../../icons/quicksop.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Read SOPs, people, sign-offs, check sheets, skills and licences; add people and assign SOPs',
		defaults: { name: 'Quick SOP' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'quickSopApi', required: true }],
		requestDefaults: {
			baseURL: '={{$credentials.baseUrl}}',
			headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				default: 'signoff',
				options: [
					{ name: 'Assignment', value: 'assignment' },
					{ name: 'Check Sheet', value: 'checkSheet' },
					{ name: 'Licence', value: 'certificate' },
					{ name: 'Person', value: 'person' },
					{ name: 'Sign-Off', value: 'signoff' },
					{ name: 'Skill', value: 'skill' },
					{ name: 'SOP', value: 'sop' },
				],
			},

			// SOP
			operation('sop', 'getMany', [
				{
					name: 'Get',
					value: 'get',
					action: 'Get an SOP with its steps',
					routing: { request: { method: 'GET', url: '=/v1/sops/{{$parameter.sopId}}' } },
				},
				{
					name: 'Get Many',
					value: 'getMany',
					action: 'Get published SOPs',
					routing: list('/v1/sops'),
				},
			]),
			{
				displayName: 'SOP ID',
				name: 'sopId',
				type: 'string',
				required: true,
				default: '',
				description: 'The ID of the SOP. Get it from the Get Many operation.',
				displayOptions: show('sop', 'get'),
			},
			limit('sop'),

			// Person
			operation('person', 'getMany', [
				{
					name: 'Add',
					value: 'add',
					action: 'Add a person',
					routing: {
						request: {
							method: 'POST',
							url: '/v1/people',
							body: {
								name: '={{$parameter.name}}',
								email: '={{$parameter.additionalFields.email || undefined}}',
								role: '={{$parameter.additionalFields.role || "staff"}}',
								jobRoles: splitList('jobRoles'),
								sites: splitList('sites'),
							},
						},
					},
				},
				{ name: 'Get Many', value: 'getMany', action: 'Get people', routing: list('/v1/people') },
			]),
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				required: true,
				default: '',
				displayOptions: show('person', 'add'),
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: show('person', 'add'),
				options: [
					{
						displayName: 'Email',
						name: 'email',
						type: 'string',
						placeholder: 'name@email.com',
						default: '',
						description: 'Leave empty for staff who sign in with a PIN',
					},
					{
						displayName: 'Job Roles',
						name: 'jobRoles',
						type: 'string',
						default: '',
						description: 'Comma-separated, matching job roles set up in Quick SOP',
					},
					{
						displayName: 'Role',
						name: 'role',
						type: 'options',
						default: 'staff',
						options: [
							{ name: 'Editor', value: 'editor' },
							{ name: 'Staff', value: 'staff' },
						],
					},
					{
						displayName: 'Sites',
						name: 'sites',
						type: 'string',
						default: '',
						description: 'Comma-separated site names',
					},
				],
			},
			limit('person'),

			// Sign-off
			operation('signoff', 'getMany', [
				{
					name: 'Get Many',
					value: 'getMany',
					action: 'Get sign offs',
					routing: list('/v1/signoffs', { since: '={{$parameter.filters.since || undefined}}' }),
				},
			]),
			limit('signoff'),

			// Check sheet
			operation('checkSheet', 'getMany', [
				{
					name: 'Get Many',
					value: 'getMany',
					action: 'Get check sheets',
					routing: list('/v1/check-sheets', {
						since: '={{$parameter.filters.since || undefined}}',
						result: '={{$parameter.filters.result || undefined}}',
					}),
				},
			]),
			limit('checkSheet'),

			// Filters for sign-offs and check sheets
			{
				displayName: 'Filters',
				name: 'filters',
				type: 'collection',
				placeholder: 'Add Filter',
				default: {},
				displayOptions: { show: { resource: ['signoff'], operation: ['getMany'] } },
				options: [
					{
						displayName: 'Since',
						name: 'since',
						type: 'dateTime',
						default: '',
						description: 'Only sign-offs at or after this time',
					},
				],
			},
			{
				displayName: 'Filters',
				name: 'filters',
				type: 'collection',
				placeholder: 'Add Filter',
				default: {},
				displayOptions: { show: { resource: ['checkSheet'], operation: ['getMany'] } },
				options: [
					{
						displayName: 'Result',
						name: 'result',
						type: 'options',
						default: '',
						options: [
							{ name: 'Any', value: '' },
							{ name: 'Failed', value: 'fail' },
							{ name: 'Passed', value: 'pass' },
						],
					},
					{
						displayName: 'Since',
						name: 'since',
						type: 'dateTime',
						default: '',
						description: 'Only check sheets finished at or after this time',
					},
				],
			},

			// Skill
			operation('skill', 'getMany', [
				{
					name: 'Get Many',
					value: 'getMany',
					action: 'Get skills matrix entries',
					routing: list('/v1/skills'),
				},
			]),
			limit('skill'),

			// Licence
			operation('certificate', 'getMany', [
				{
					name: 'Get Many',
					value: 'getMany',
					action: 'Get licences',
					routing: list('/v1/certificates', {
						status: '={{$parameter.filters.status || undefined}}',
					}),
				},
			]),
			{
				displayName: 'Filters',
				name: 'filters',
				type: 'collection',
				placeholder: 'Add Filter',
				default: {},
				displayOptions: { show: { resource: ['certificate'], operation: ['getMany'] } },
				options: [
					{
						displayName: 'Status',
						name: 'status',
						type: 'options',
						default: '',
						options: [
							{ name: 'Any', value: '' },
							{ name: "Doesn't Expire", value: 'no_expiry' },
							{ name: 'Expired', value: 'expired' },
							{ name: 'Expiring Within 60 Days', value: 'expiring' },
							{ name: 'Valid', value: 'valid' },
						],
					},
				],
			},
			limit('certificate'),

			// Assignment
			operation('assignment', 'create', [
				{
					name: 'Create',
					value: 'create',
					action: 'Assign an SOP',
					routing: {
						request: {
							method: 'POST',
							url: '/v1/assignments',
							body: {
								sopId: '={{$parameter.sopId}}',
								targets:
									"={{[{ kind: $parameter.kind, value: $parameter.kind === 'everyone' ? null : $parameter.value }]}}",
								dueDays: '={{$parameter.dueDays}}',
							},
						},
					},
				},
				{
					name: 'Get Many',
					value: 'getMany',
					action: 'Get assignments',
					routing: list('/v1/assignments'),
				},
			]),
			{
				displayName: 'SOP ID',
				name: 'sopId',
				type: 'string',
				required: true,
				default: '',
				description: 'The ID of the SOP to assign',
				displayOptions: show('assignment', 'create'),
			},
			{
				displayName: 'Assign To',
				name: 'kind',
				type: 'options',
				required: true,
				default: 'role',
				options: [
					{ name: 'A Person (by Person ID)', value: 'member' },
					{ name: 'Everyone', value: 'everyone' },
					{ name: 'Everyone at a Site', value: 'site' },
					{ name: 'Everyone with a Job Role', value: 'role' },
				],
				displayOptions: show('assignment', 'create'),
			},
			{
				displayName: 'Person ID, Job Role or Site',
				name: 'value',
				type: 'string',
				required: true,
				default: '',
				displayOptions: show('assignment', 'create', { kind: ['member', 'role', 'site'] }),
			},
			{
				displayName: 'Days to Sign',
				name: 'dueDays',
				type: 'number',
				required: true,
				default: 7,
				typeOptions: { minValue: 0 },
				displayOptions: show('assignment', 'create'),
			},
			limit('assignment'),
		],
	};
}
