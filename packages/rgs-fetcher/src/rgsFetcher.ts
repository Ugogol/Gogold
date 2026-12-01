import type { paths } from './schema';
import { fetcher } from 'utils-fetcher';

// [DIVERGENCE GOGOLD] `rgs_url` peut arriver avec ou sans protocole (règle
// Engine #181) : `https://` n'est ajouté que s'il manque, sinon l'adresse
// devenait `https://https://…`.
const withScheme = (rgsUrl: string) => (/^https?:\/\//i.test(rgsUrl) ? rgsUrl : `https://${rgsUrl}`);

export const rgsFetcher = {
	post: async function post<
		T extends keyof paths,
		TResponse = paths[T]['post']['responses'][200]['content']['application/json'],
	>(options: {
		url: T;
		rgsUrl: string;
		variables?: paths[T]['post']['requestBody']['content']['application/json'];
	}): Promise<TResponse> {
		const response = await fetcher({
			method: 'POST',
			variables: options.variables,
			endpoint: `${withScheme(options.rgsUrl)}${options.url}`,
		});

		if (response.status !== 200) console.error('error', response);
		const data = await response.json();
		return data as TResponse;
	},
	get: async function get<
		T extends keyof paths,
		TResponse = paths[T]['get']['responses'][200]['content']['application/json'],
	>(options: { url: T; rgsUrl: string }): Promise<TResponse> {
		const response = await fetcher({
			method: 'GET',
			endpoint: `${withScheme(options.rgsUrl)}${options.url}`,
		});

		if (response.status !== 200) console.error('error', response);
		const data = await response.json();
		return data as TResponse;
	},
};
