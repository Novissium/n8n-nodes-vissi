import type {
	IDataObject,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	IPollFunctions,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

import { flattenPost, vissiApiRequest } from './GenericFunctions';

/** How many post ids are remembered per trigger, so a post fires only once. */
const KEEP_IDS = 500;

export class VissiTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Vissi Trigger',
		name: 'vissiTrigger',
		icon: 'file:vissi.svg',
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"]}}',
		description: 'Starts the workflow when a post in Vissi is published, failed, scheduled or saved as a draft',
		defaults: { name: 'Vissi Trigger' },
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'vissiApi', required: true }],
		properties: [
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				default: 'published',
				options: [
					{ name: 'New Draft', value: 'drafts', description: 'A new draft is saved in Vissi' },
					{ name: 'New Published Post', value: 'published', description: 'A post has been published' },
					{ name: 'New Scheduled Post', value: 'scheduled', description: 'A post is scheduled for later' },
					{ name: 'Post Failed', value: 'failed', description: 'A post could not be published on a channel' },
				],
			},
			{
				displayName: 'Include Posts Made Outside Vissi',
				name: 'includeImported',
				type: 'boolean',
				default: false,
				displayOptions: { show: { event: ['published'] } },
				description:
					'Whether to also trigger on earlier posts Vissi loads from your channels, including posts made directly on the network',
			},
		],
	};

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const event = this.getNodeParameter('event') as string;
		const includeImported = event === 'published' && (this.getNodeParameter('includeImported', false) as boolean);
		const staticData = this.getWorkflowStaticData('node');
		const key = `seen_${event}`;
		const seen = new Set<number>((staticData[key] as number[] | undefined) ?? []);
		const firstRun = staticData[key] === undefined;

		const data = await vissiApiRequest.call(this, 'GET', '/posts', undefined, { status: event, limit: 50 });
		let posts = (data.posts as IDataObject[] | undefined) ?? [];

		if (!includeImported) {
			posts = posts.filter((post) => post.source !== 'import');
		}

		// A manual test shows the newest post, so its fields can be used while building the workflow.
		if (this.getMode() === 'manual') {
			return posts.length ? [this.helpers.returnJsonArray([flattenPost(posts[0])])] : null;
		}

		const fresh = posts.filter((post) => !seen.has(post.id as number));
		const ids = [...posts.map((post) => post.id as number), ...seen].filter((id, index, all) => all.indexOf(id) === index);
		staticData[key] = ids.slice(0, KEEP_IDS);

		// When the workflow is switched on, the posts that already exist do not start it.
		if (firstRun || fresh.length === 0) {
			return null;
		}

		return [this.helpers.returnJsonArray(fresh.map(flattenPost))];
	}
}
