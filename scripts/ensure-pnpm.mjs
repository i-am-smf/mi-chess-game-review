const userAgent = process.env.npm_config_user_agent ?? ''

if (!userAgent.startsWith('pnpm')) {
  console.error(
    [
      'This project uses pnpm so Vercel can install with a frozen lockfile.',
      'Run `pnpm install` after changing dependencies.',
      'Do not use `npm install` or `yarn` — those leave pnpm-lock.yaml outdated.',
    ].join('\n'),
  )
  process.exit(1)
}
