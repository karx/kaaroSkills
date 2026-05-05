  kaaroSkills (registry)          kaaroSessions
  ─────────────────────           ─────────────────────────────
  Discovers skills from           Reads ~/.claude/projects/ JSONL
    ~/.claude/skills/             Builds session graph
    .claude/skills/               Serves force-directed viz
    (any path in kaaroRC)
                                      └─ WAF submodule
  CLI interface:                          Watches session stream
    list, install, edit,                  Applies rules/filters
    context, serve, etc.                  (agent behavior layer)

  Not a server. No WAF.           Not a registry. WAF lives here.


  