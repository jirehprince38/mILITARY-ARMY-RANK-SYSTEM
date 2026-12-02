import { RANKS } from "@/lib/ranks";

export type StoredPlayer = {
  roblox_user_id: string;
  username: string;
  display_name: string;
  rank_code: string;
  rank_name: string;
  tier: string;
  division_name: string;
  division_rank: string | null;
  division_logo: string | null;
  updated_at: string;
  updated_by: string;
};

export type AuditEntry = {
  roblox_user_id: string;
  username: string;
  old_rank_code: string | null;
  new_rank_code: string;
  changed_by: string;
  changed_at: string;
};

export type StoreData = {
  players: StoredPlayer[];
  audit: AuditEntry[];
  updated_at: string | null;
};

const API = "https://api.github.com";
const FILE_PATH = "data/players.json";

function config() {
  const token = process.env.GITHUB_TOKEN;
  const owner = process.env.GITHUB_OWNER;
  const repo = process.env.GITHUB_REPO;
  const branch = process.env.GITHUB_BRANCH || "main";

  if (!token || !owner || !repo) {
    throw new Error("GitHub storage is not configured. Set GITHUB_TOKEN, GITHUB_OWNER, and GITHUB_REPO.");
  }
  return { token, owner, repo, branch };
}

function headers(token: string, json = false): HeadersInit {
  return {
    Accept: "application/vnd.github+json",
    Authorization: \`Bearer \${token}\`,
    "X-GitHub-Api-Version": "2022-11-28",
    ...(json ? { "Content-Type": "application/json" } : {})
  };
}

function normalizeStore(value: Partial<StoreData> | null | undefined): StoreData {
  return {
    players: Array.isArray(value?.players) ? value.players : [],
    audit: Array.isArray(value?.audit) ? value.audit : [],
    updated_at: value?.updated_at || null
  };
}

export function rankCatalog() {
  return [
    { code: "CIVILIAN", name: "Civilian", tier: "Pre-Enlistment", sort_order: 0 },
    ...RANKS.map((rank, index) => ({
      code: rank[0],
      name: rank[1],
      tier: rank[2],
      sort_order: index + 1
    }))
  ];
}

function decodeFileContent(content: string) {
  return Buffer.from(content.replace(/\s/g, ""), "base64").toString("utf8");
}

export async function readStore(): Promise<StoreData> {
  const { token, owner, repo, branch } = config();
  const url = \`\${API}/repos/\${owner}/\${repo}/contents/\${FILE_PATH}?ref=\${encodeURIComponent(branch)}\`;
  const response = await fetch(url, {
    headers: headers(token),
    cache: "no-store"
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error("[USMA] GitHub storage read failed:", response.status, detail);
    throw new Error(\`GitHub storage read failed (HTTP \${response.status}).\`);
  }

  const file = await response.json();
  if (file.encoding !== "base64" || typeof file.content !== "string" || typeof file.sha !== "string") {
    throw new Error("GitHub storage file response was invalid.");
  }

  return normalizeStore(JSON.parse(decodeFileContent(file.content)));
}

export async function updateStore(
  mutate: (store: StoreData) => void
): Promise<StoreData> {
  const { token, owner, repo, branch } = config();
  const url = \`\${API}/repos/\${owner}/\${repo}/contents/\${FILE_PATH}\`;

  for (let attempt = 0; attempt < 4; attempt++) {
    const readResponse = await fetch(\`\${url}?ref=\${encodeURIComponent(branch)}\`, {
      headers: headers(token),
      cache: "no-store"
    });

    if (!readResponse.ok) {
      const detail = await readResponse.text();
      console.error("[USMA] GitHub storage read-before-write failed:", readResponse.status, detail);
      throw new Error(\`GitHub storage read failed (HTTP \${readResponse.status}).\`);
    }

    const file = await readResponse.json();
    const store = normalizeStore(JSON.parse(decodeFileContent(String(file.content || ""))));

    mutate(store);
    store.updated_at = new Date().toISOString();

    const content = Buffer.from(JSON.stringify(store, null, 2) + "\n", "utf8").toString("base64");
    const writeResponse = await fetch(url, {
      method: "PUT",
      headers: headers(token, true),
      body: JSON.stringify({
        message: "Update USMA personnel records",
        content,
        sha: file.sha,
        branch
      }),
      cache: "no-store"
    });

    if (writeResponse.ok) return store;

    const detail = await writeResponse.text();
    if ((writeResponse.status === 409 || writeResponse.status === 422) && attempt < 3) {
      continue;
    }

    console.error("[USMA] GitHub storage write failed:", writeResponse.status, detail);
    throw new Error(\`GitHub storage write failed (HTTP \${writeResponse.status}).\`);
  }

  throw new Error("GitHub storage changed repeatedly. Please retry the action.");
}
