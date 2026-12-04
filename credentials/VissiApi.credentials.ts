import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class VissiApi implements ICredentialType {
	name = 'vissiApi';

	displayName = 'Vissi API';

	documentationUrl = 'https://vissiai.com/features/claude-chatgpt';

	icon = 'file:../nodes/Vissi/vissi.svg' as const;

	properties: INodeProperties[] = [
		{
			displayName: 'Access Key',
			name: 'accessKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'In Vissi, open "Connect your AI" and create an access key under "Access keys for other AI tools". Choose "Full access" if n8n should publish and schedule posts. The key starts with vsk_.',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://vissiai.com',
			description: 'Only change this if Vissi told you to use another address',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.accessKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/api/v1/account',
			method: 'GET',
			headers: { Accept: 'application/json' },
		},
	};
}
