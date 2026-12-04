import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	ILoadOptionsFunctions,
	IPollFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

type Context = IExecuteFunctions | ILoadOptionsFunctions | IPollFunctions;

/**
 * Calls Vissi's public REST API (/api/v1). Vissi applies the same rules as in the app:
 * the access key's level, the plan, the terms and the warnings before posting.
 */
export async function vissiApiRequest(
	this: Context,
	method: IHttpRequestMethods,
	path: string,
	body?: IDataObject,
	qs?: IDataObject,
): Promise<IDataObject> {
	const credentials = await this.getCredentials('vissiApi');
	const baseUrl = String(credentials.baseUrl || 'https://vissiai.com').replace(/\/+$/, '');

	try {
		return (await this.helpers.httpRequestWithAuthentication.call(this, 'vissiApi', {
			method,
			url: `${baseUrl}/api/v1${path}`,
			headers: { Accept: 'application/json' },
			...(body ? { body } : {}),
			...(qs ? { qs } : {}),
			json: true,
		})) as IDataObject;
	} catch (error) {
		const response = (error as JsonObject).response as JsonObject | undefined;
		const data = (response?.body ?? (error as JsonObject).description) as JsonObject | undefined;
		const message = typeof data === 'object' && data !== null && data.message ? String(data.message) : undefined;

		throw new NodeApiError(this.getNode(), error as JsonObject, message ? { message } : {});
	}
}

/** Adds the most used values of a post as flat fields, so they can be used directly in later nodes. */
export function flattenPost(post: IDataObject): IDataObject {
	const channels = (post.channels as IDataObject[] | undefined) ?? [];
	const published = channels.filter((channel) => channel.url);
	const failed = channels.filter((channel) => channel.error);

	return {
		...post,
		channel_names: channels
			.map((channel) => channel.channel_name)
			.filter(Boolean)
			.join(', '),
		platforms: [...new Set(channels.map((channel) => channel.platform_name ?? channel.platform))].join(', '),
		url: published.length ? published[0].url : null,
		published_at: published.length ? published[0].published_at : null,
		error:
			failed.map((channel) => `${channel.channel_name ?? channel.platform}: ${channel.error}`).join('\n') ||
			null,
	};
}
