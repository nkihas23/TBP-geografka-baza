export async function apiRequest<T>(path:string, options: RequestInit = {}): Promise<T>{
  const headers = new Headers(options.headers);

  headers.set("Accept", "application/json");

  if(typeof options.body === "string" && !headers.has("Content-Type")){
    headers.set("Content-Type", "application/json");
  }

  const timeout = AbortSignal.timeout(8000);

  const signal = options.signal ? AbortSignal.any([options.signal, timeout]): timeout;

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
    signal
  })

  if(response.status === 204){
    return undefined as T;
  }

  const isJson = response.headers.get("content-type")?.includes("json");

  const data:unknown = isJson ? await response.json() : null;

  if(!response.ok){
    const message = typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string" ? data.message : `API zahtjev nije uspio (${response.status})`;

    throw new ApiError(message, response.status);
  }

  if(data === null){
    throw new Error("API nije vratio očekivani JSON odgovor")
  }

  return data as T;

}

export class ApiError extends Error{
  status: number;

  constructor(message:string, status:number){
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function porukaGreske(error: unknown): string {
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return "Poslužitelj nije odgovorio na vrijeme. Pokušaj ponovno.";
  }

  if (error instanceof TypeError) {
    return "Nije moguće povezati se s poslužiteljem.";
  }

  return error instanceof Error ? error.message : "Dogodila se neočekivana pogreška.";
}