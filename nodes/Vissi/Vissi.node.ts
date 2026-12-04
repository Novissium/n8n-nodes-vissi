import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { flattenPost, vissiApiRequest } from './GenericFunctions';

const STATUSES = [
	{ name: 'All', value: 'all' },
	{ name: 'Drafts', value: 'drafts' },
	{ name: 'Failed', value: 'failed' },
	{ name: 'Published', value: 'published' },
	{ name: 'Scheduled', value: 'scheduled' },
];

export class Vissi implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Vissi',
		name: 'vissi',
		icon: 'file:vissi.svg',
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Publish, schedule and find social media posts with Vissi',
		defaults: { name: 'Vissi' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'vissiApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Channel', value: 'channel' },
					{ name: 'Post', value: 'post' },
				],
				default: 'post',
			},

			// Channel
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['channel'] } },
				options: [
					{
						name: 'Get Many',
						value: 'getAll',
						action: 'Get many channels',
						description: 'List the connected social media channels',
					},
				],
				default: 'getAll',
			},

			// Post
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['post'] } },
				options: [
					{
						name: 'Create',
						value: 'create',
						action: 'Create a post',
						description: 'Publish a post now, schedule it, queue it or save it as a draft',
					},
					{ name: 'Delete', value: 'delete', action: 'Delete a post', description: 'Delete a post' },
					{ name: 'Get', value: 'get', action: 'Get a post', description: 'Get a post by its ID' },
					{ name: 'Get Many', value: 'getAll', action: 'Get many posts', description: 'List posts, newest first' },
				],
				default: 'create',
			},
			{
				displayName: 'Channel Names or IDs',
				name: 'channelIds',
				type: 'multiOptions',
				typeOptions: { loadOptionsMethod: 'getChannels' },
				required: true,
				default: [],
				displayOptions: { show: { resource: ['post'], operation: ['create'] } },
				description:
					'The channels to post to. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
			{
				displayName: 'Text',
				name: 'text',
				type: 'string',
				typeOptions: { rows: 4 },
				required: true,
				default: '',
				displayOptions: { show: { resource: ['post'], operation: ['create'] } },
				description: 'The text of the post, exactly as it should appear',
			},
			{
				displayName: 'When',
				name: 'when',
				type: 'options',
				default: 'now',
				displayOptions: { show: { resource: ['post'], operation: ['create'] } },
				options: [
					{ name: 'Publish Now', value: 'now' },
					{ name: 'At a Set Time', value: 'time' },
					{ name: 'Next Free Posting Time', value: 'queue' },
					{ name: 'Save as Draft', value: 'draft' },
				],
			},
			{
				displayName: 'Date and Time',
				name: 'scheduledAt',
				type: 'dateTime',
				required: true,
				default: '',
				displayOptions: { show: { resource: ['post'], operation: ['create'], when: ['time'] } },
				description: 'When to publish. Without a time zone, the time zone of the Vissi account applies.',
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: { show: { resource: ['post'], operation: ['create'] } },
				options: [
					{
						displayName: 'Image Description (Alt Text)',
						name: 'mediaDescription',
						type: 'string',
						default: '',
						description: 'Describes the images for people who cannot see them',
					},
					{
						displayName: 'Image or Video URLs',
						name: 'mediaUrls',
						type: 'string',
						default: '',
						description: 'Public https addresses of images or videos, separated by commas or new lines',
					},
					{
						displayName: 'Pinterest: Link',
						name: 'pinterestLink',
						type: 'string',
						default: '',
						description: 'Web address the Pin leads to',
					},
					{
						displayName: 'Pinterest: Pin Title',
						name: 'pinterestTitle',
						type: 'string',
						default: '',
					},
					{
						displayName: 'Post Even With Warnings',
						name: 'acknowledgeNotes',
						type: 'boolean',
						default: false,
						description:
							'Whether to post even if Vissi warns about many posts in a short time, posts at night or the same text twice',
					},
					{
						displayName: 'TikTok: Who Can See the Post',
						name: 'tiktokPrivacy',
						type: 'options',
						default: 'PUBLIC_TO_EVERYONE',
						options: [
							{ name: 'Everyone', value: 'PUBLIC_TO_EVERYONE' },
							{ name: 'Followers', value: 'FOLLOWER_OF_CREATOR' },
							{ name: 'Friends', value: 'MUTUAL_FOLLOW_FRIENDS' },
							{ name: 'Only Me', value: 'SELF_ONLY' },
						],
					},
					{
						displayName: 'YouTube: Video Title',
						name: 'youtubeTitle',
						type: 'string',
						default: '',
					},
					{
						displayName: 'YouTube: Who Can See the Video',
						name: 'youtubePrivacy',
						type: 'options',
						default: 'public',
						options: [
							{ name: 'Private', value: 'private' },
							{ name: 'Public', value: 'public' },
							{ name: 'Unlisted', value: 'unlisted' },
						],
					},
				],
			},
			{
				displayName: 'Post ID',
				name: 'postId',
				type: 'number',
				required: true,
				default: 0,
				displayOptions: { show: { resource: ['post'], operation: ['get', 'delete'] } },
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'all',
				options: STATUSES,
				displayOptions: { show: { resource: ['post'], operation: ['getAll'] } },
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 50 },
				default: 50,
				displayOptions: { show: { resource: ['post'], operation: ['getAll'] } },
				description: 'Max number of results to return',
			},
		],
	};

	methods = {
		loadOptions: {
			async getChannels(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const data = await vissiApiRequest.call(this, 'GET', '/channels');
				const channels = (data.channels as IDataObject[] | undefined) ?? [];

				return channels.map((channel) => ({
					name: `${channel.platform_name ?? channel.platform}: ${channel.name}`,
					value: channel.id as number,
				}));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				let result: IDataObject | IDataObject[] = {};

				if (resource === 'channel' && operation === 'getAll') {
					const data = await vissiApiRequest.call(this, 'GET', '/channels');
					result = (data.channels as IDataObject[] | undefined) ?? [];
				}

				if (resource === 'post' && operation === 'create') {
					result = await createPost.call(this, i);
				}

				if (resource === 'post' && operation === 'get') {
					const id = this.getNodeParameter('postId', i) as number;
					const data = await vissiApiRequest.call(this, 'GET', `/posts/${id}`);
					result = flattenPost((data.post as IDataObject) ?? {});
				}

				if (resource === 'post' && operation === 'delete') {
					const id = this.getNodeParameter('postId', i) as number;
					result = await vissiApiRequest.call(this, 'DELETE', `/posts/${id}`);
				}

				if (resource === 'post' && operation === 'getAll') {
					const data = await vissiApiRequest.call(this, 'GET', '/posts', undefined, {
						status: this.getNodeParameter('status', i) as string,
						limit: this.getNodeParameter('limit', i) as number,
					});
					result = ((data.posts as IDataObject[] | undefined) ?? []).map(flattenPost);
				}

				const executionData = this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
					itemData: { item: i },
				});
				returnData.push(...executionData);
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}

				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}

async function createPost(this: IExecuteFunctions, i: number): Promise<IDataObject> {
	const channelIds = (this.getNodeParameter('channelIds', i) as Array<string | number>)
		.map((id) => Number(id))
		.filter((id) => !Number.isNaN(id));
	const text = this.getNodeParameter('text', i) as string;
	const when = this.getNodeParameter('when', i) as string;
	const extra = this.getNodeParameter('additionalFields', i) as IDataObject;

	if (channelIds.length === 0) {
		throw new NodeOperationError(this.getNode(), 'Please choose at least one channel', { itemIndex: i });
	}

	// Images and videos are first copied to Vissi from their public address, then attached by their file id.
	const media: IDataObject[] = [];
	const urls = String(extra.mediaUrls ?? '')
		.split(/[\n,]+/)
		.map((url) => url.trim())
		.filter((url) => url !== '');

	for (const url of urls) {
		const imported = await vissiApiRequest.call(this, 'POST', '/media', {
			url,
			...(extra.mediaDescription ? { description: extra.mediaDescription } : {}),
		});
		media.push({ id: (imported.file as IDataObject).id });
	}

	const args: IDataObject = { text, channel_ids: channelIds };

	if (media.length) args.media = media;
	if (when === 'draft') args.draft = true;
	if (when === 'time') args.scheduled_at = this.getNodeParameter('scheduledAt', i) as string;
	if (when === 'queue') args.use_queue = true;
	if (extra.acknowledgeNotes) args.acknowledge_notes = true;

	const options: IDataObject = {};

	if (extra.youtubeTitle || extra.youtubePrivacy) {
		options.youtube = {
			...(extra.youtubeTitle ? { title: extra.youtubeTitle } : {}),
			...(extra.youtubePrivacy ? { privacy: extra.youtubePrivacy } : {}),
		};
	}

	if (extra.tiktokPrivacy) options.tiktok = { privacy: extra.tiktokPrivacy };

	if (extra.pinterestTitle || extra.pinterestLink) {
		options.pinterest = {
			...(extra.pinterestTitle ? { title: extra.pinterestTitle } : {}),
			...(extra.pinterestLink ? { link: extra.pinterestLink } : {}),
		};
	}

	if (Object.keys(options).length) args.platform_options = options;

	const data = await vissiApiRequest.call(this, 'POST', '/posts', args);

	return { message: data.message, ...flattenPost((data.post as IDataObject) ?? {}) };
}
