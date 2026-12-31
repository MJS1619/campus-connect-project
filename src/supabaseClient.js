import { createClient } from "@supabase/supabase-js";

// 👇 Paste your Supabase Project URL here (base URL only, without "/rest/v1/" or curly braces)
const SUPABASE_URL = "https://gzpccielyndjprimzcya.supabase.co";

// 👇 Paste your Supabase public (publishable) key here (without curly braces)
const SUPABASE_PUBLIC_KEY = "sb_publishable_20OiUfMm_BRuZA4j4FqGTQ_-NEfjBvM";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
