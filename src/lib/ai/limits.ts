// Shared client/server limits: keep expensive analyses and prompts bounded.
export const MAX_RESUME_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_RESUME_TEXT_CHARS = 30000;
export const MAX_MATCH_RESUME_CHARS = 20000;
export const MAX_JOB_DESCRIPTION_CHARS = 6000;
export const MAX_AI_ROLE_CHARS = 120;
export const MAX_AI_PROMPT_CHARS = 4000;
export const MAX_AI_REWRITE_CHARS = 2500;
