import type {
	Icon,
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class QuickSopApi implements ICredentialType {
	name = 'quickSopApi';
	displayName = 'Quick SOP API';
	icon: Icon = { light: 'file:../icons/quicksop.svg', dark: 'file:../icons/quicksop.dark.svg' };
	documentationUrl = 'https://github.com/BoomChukkaLaka/n8n-nodes-quicksop?tab=readme-ov-file#credentials';
	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'Make one in the Quick SOP web dashboard: Settings, API and webhooks, New key',
		},
		{
			displayName: 'API Address',
			name: 'baseUrl',
			type: 'string',
			default: 'https://app.quicksophq.com',
			description: 'Leave as it is unless Quick SOP support gives you another address',
		},
	];
	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: { headers: { Authorization: '=Bearer {{$credentials.apiKey}}' } },
	};
	test: ICredentialTestRequest = {
		request: { baseURL: '={{$credentials.baseUrl}}', url: '/v1/me' },
	};
}
