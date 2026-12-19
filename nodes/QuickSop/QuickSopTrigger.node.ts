import { createHmac, timingSafeEqual } from 'crypto';
import {
	NodeConnectionTypes,
	type IDataObject,
	type IHookFunctions,
	type INodeType,
	type INodeTypeDescription,
	type IWebhookFunctions,
	type IWebhookResponseData,
} from 'n8n-workflow';

export const EVENTS = [
	['Action Closed', 'action.closed'],
	['Action Raised', 'action.raised'],
	['Licence Added', 'certificate.added'],
	['Licence Expired', 'certificate.expired'],
	['Licence Expiring Soon', 'certificate.expiring'],
	['Check Sheet Completed', 'check_sheet.completed'],
	['Check Sheet Failed', 'check_sheet.failed'],
	['Check Sheet Reviewed (QC)', 'check_sheet.reviewed'],
	['Person Invited', 'person.invited'],
	['Person Joined', 'person.joined'],
	['Person Removed', 'person.removed'],
	['Sign-Off Created', 'signoff.created'],
	['Skill Signed Off', 'competence.recorded'],
	['SOP Assigned', 'assignment.created'],
	['SOP Published', 'sop.published'],
	['SOP Reviewed', 'sop.reviewed'],
	['SOP Waiting for Approval', 'sop.submitted'],
	['Training Overdue', 'training.overdue'],
] as const;

/** Same check as the API docs: t=<unix>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>, within 5 minutes. */
export function verify(
	secret: string,
	body: string,
	header: string | undefined,
	nowS = Math.floor(Date.now() / 1000),
): boolean {
	if (!header) return false;
	const parts = Object.fromEntries(header.split(',').map((p) => p.split('=', 2)));
	const t = Number(parts.t);
	if (!Number.isFinite(t) || Math.abs(nowS - t) > 300 || !parts.v1) return false;
	const want = Buffer.from(createHmac('sha256', secret).update(`${t}.${body}`).digest('hex'));
	const got = Buffer.from(String(parts.v1));
	return want.length === got.length && timingSafeEqual(want, got);
}

export class QuickSopTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Quick SOP Trigger',
		name: 'quickSopTrigger',
		icon: { light: 'file:../../icons/quicksop.svg', dark: 'file:../../icons/quicksop.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow the moment something happens in Quick SOP',
		defaults: { name: 'Quick SOP Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'quickSopApi', required: true }],
		webhooks: [
			{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' },
		],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				default: ['check_sheet.failed'],
				options: EVENTS.map(([name, value]) => ({ name, value })),
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (!data.webhookId) return false;
				const creds = await this.getCredentials('quickSopApi');
				const r = (await this.helpers.httpRequestWithAuthentication.call(this, 'quickSopApi', {
					method: 'GET',
					url: `${creds.baseUrl}/v1/webhooks`,
					json: true,
				})) as { data: { id: string; url: string }[] };
				return r.data.some(
					(w) => w.id === data.webhookId && w.url === this.getNodeWebhookUrl('default'),
				);
			},
			async create(this: IHookFunctions): Promise<boolean> {
				const creds = await this.getCredentials('quickSopApi');
				const r = (await this.helpers.httpRequestWithAuthentication.call(this, 'quickSopApi', {
					method: 'POST',
					url: `${creds.baseUrl}/v1/webhooks`,
					json: true,
					body: {
						url: this.getNodeWebhookUrl('default'),
						events: this.getNodeParameter('events') as string[],
					},
				})) as { id: string; secret: string };
				const data = this.getWorkflowStaticData('node');
				data.webhookId = r.id;
				data.secret = r.secret;
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (data.webhookId) {
					const creds = await this.getCredentials('quickSopApi');
					try {
						await this.helpers.httpRequestWithAuthentication.call(this, 'quickSopApi', {
							method: 'DELETE',
							url: `${creds.baseUrl}/v1/webhooks/${data.webhookId}`,
							json: true,
						});
					} catch (error) {
						// Usually it is already gone on our side. Log it and carry on so the workflow can still be turned off.
						this.logger.warn(
							`Quick SOP Trigger: could not delete webhook ${String(data.webhookId)}`,
							{ error },
						);
					}
					delete data.webhookId;
					delete data.secret;
				}
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject() as unknown as { rawBody?: Buffer; body: IDataObject };
		const secret = this.getWorkflowStaticData('node').secret as string | undefined;
		const raw = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body);
		const header = this.getHeaderData()['quick-sop-signature'] as string | undefined;
		if (!secret || !verify(secret, raw, header)) {
			this.getResponseObject().status(401).send('Bad signature');
			return { noWebhookResponse: true };
		}
		const b = req.body as { id?: string; type?: string; createdAt?: string; data?: IDataObject };
		if (b.type === 'ping') return { workflowData: [] };
		return {
			workflowData: [
				this.helpers.returnJsonArray([
					{ id: b.id, type: b.type, createdAt: b.createdAt, ...(b.data ?? {}) },
				]),
			],
		};
	}
}
