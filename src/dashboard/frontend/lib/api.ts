const BACKEND_ROUTE_PATTERNS = [
	"/api/",
	"/vips/",
	"/servidor/",
	"/auth/",
	"/user/",
	"/client/",
	"/dashboard/api/",
	"/admin/",
	"/bot/",
];

const getApiUrl = (endpoint: string): string => {
	const isBackendRoute = BACKEND_ROUTE_PATTERNS.some((pattern) =>
		endpoint.startsWith(pattern)
	);

	let baseUrl: string;

	if (typeof window !== "undefined") {
		if (isBackendRoute) {
			baseUrl =
				process.env.NEXT_PUBLIC_BACKEND_URL ||
				process.env.NEXT_PUBLIC_API_URL ||
				"http://localhost:80";
		} else {
			baseUrl = window.location.origin;
		}
	} else {
		baseUrl =
			process.env.NEXT_PUBLIC_BACKEND_URL ||
			process.env.NEXT_PUBLIC_API_URL ||
			process.env.API_URL ||
			"http://localhost:80";
	}

	return baseUrl;
};

async function lancarErroHttp(response: Response, arquivo = false): Promise<never> {
	if (response.status === 413) {
		throw new Error(
			arquivo
				? "Arquivo muito grande. Reduza o tamanho da imagem."
				: "Dados muito grandes. Reduza o tamanho da imagem."
		);
	}
	let mensagem = "";
	try {
		const data = await response.json();
		mensagem = data?.message || data?.erro || data?.error || "";
	} catch {}
	if (!mensagem && response.status === 401) mensagem = "Não autenticado. Faça login novamente.";
	if (!mensagem && response.status === 403) mensagem = "Acesso negado. Você não tem permissão.";
	const erro = new Error(mensagem || `HTTP error! status: ${response.status}`) as Error & {
		status?: number;
	};
	erro.status = response.status;
	throw erro;
}

export const api = {
	async get(endpoint: string) {
		const url = `${getApiUrl(endpoint)}${endpoint}`;
		const token =
			typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;

		const response = await fetch(url, {
			method: "GET",
			credentials: "include",
			headers: {
				"Content-Type": "application/json",
				...(token ? { Authorization: `Bearer ${token}` } : {}),
			},
		});
		if (!response.ok) await lancarErroHttp(response);

		return response.json();
	},
	async getBlob(endpoint: string): Promise<Blob> {
		const token =
			typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
		const response = await fetch(`${getApiUrl(endpoint)}${endpoint}`, {
			credentials: "include",
			headers: token ? { Authorization: `Bearer ${token}` } : {},
		});
		if (!response.ok) await lancarErroHttp(response);
		return response.blob();
	},
	async post(endpoint: string, data: any) {
		const url = `${getApiUrl(endpoint)}${endpoint}`;
		const token =
			typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;

		const response = await fetch(url, {
			method: "POST",
			credentials: "include",
			headers: {
				"Content-Type": "application/json",
				...(token ? { Authorization: `Bearer ${token}` } : {}),
			},
			body: JSON.stringify(data),
		});

		if (!response.ok) await lancarErroHttp(response);

		return response.json();
	},
	async put(endpoint: string, data: any) {
		const url = `${getApiUrl(endpoint)}${endpoint}`;
		const stringifiedData = JSON.stringify(data);
		const token =
			typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;

		const response = await fetch(url, {
			method: "PUT",
			credentials: "include",
			headers: {
				"Content-Type": "application/json",
				...(token ? { Authorization: `Bearer ${token}` } : {}),
			},
			body: stringifiedData,
		});

		if (!response.ok) await lancarErroHttp(response);

		return response.json();
	},
	async patch(endpoint: string, data: any) {
		const url = `${getApiUrl(endpoint)}${endpoint}`;
		const token =
			typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;

		const response = await fetch(url, {
			method: "PATCH",
			credentials: "include",
			headers: {
				"Content-Type": "application/json",
				...(token ? { Authorization: `Bearer ${token}` } : {}),
			},
			body: JSON.stringify(data),
		});

		if (!response.ok) await lancarErroHttp(response);

		return response.json();
	},
	async delete(endpoint: string) {
		const url = `${getApiUrl(endpoint)}${endpoint}`;
		const token =
			typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;

		const response = await fetch(url, {
			method: "DELETE",
			credentials: "include",
			headers: {
				"Content-Type": "application/json",
				...(token ? { Authorization: `Bearer ${token}` } : {}),
			},
		});

		if (!response.ok) await lancarErroHttp(response);

		return response.json();
	},

	async postFile(endpoint: string, formData: FormData) {
		const url = `${getApiUrl(endpoint)}${endpoint}`;
		const token =
			typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;

		const response = await fetch(url, {
			method: "POST",
			credentials: "include",
			headers: {
				...(token ? { Authorization: `Bearer ${token}` } : {}),
			},
			body: formData,
		});

		if (!response.ok) await lancarErroHttp(response, true);

		return response.json();
	},

	async putFile(endpoint: string, formData: FormData) {
		const url = `${getApiUrl(endpoint)}${endpoint}`;
		const token =
			typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;

		const response = await fetch(url, {
			method: "PUT",
			credentials: "include",
			headers: {
				...(token ? { Authorization: `Bearer ${token}` } : {}),
			},
			body: formData,
		});

		if (!response.ok) await lancarErroHttp(response, true);

		return response.json();
	},
};

export default api;
