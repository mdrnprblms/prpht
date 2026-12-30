/* Everything that changes from one brand to the next, apart from the pictures (logo.svg, icons/), the colours and type at
   the top of style.css, and the words in beta/*.html and the manifest. */
export const BRAND = {
  name: 'prpht',
  site: 'prpht.net', // where the app lives, as people type it
  accent: '#A6BE47', // the same as --accent, for the few places that need the number itself
  stake: 100, // pence: the flat stake for a bet, a game or a group bet, and the most on one. The database checks the same
  stakeWords: 'One pound',
  server: 'https://wlobgdezxpixbnhfzhcz.supabase.co',
  key: 'sb_publishable_DeFWKS_UUJxZG1umUex0bQ_2NG2bN06', // public by design; the database enforces access
  humanKey: '0x4AAAAAAHKODK324kSurXEq', // Cloudflare Turnstile, also public; Supabase holds the secret half
  // notifications: the public half of the pair whose other half the server holds
  pushKey: 'BL0k7zkyGELcyDIE3lEoWm07ckFKa1rjwkO4mVT5Uwb35RRYehgN5yMxtvdCdO4DCFftI7HwCCStQ7mvw8vWg28',
};
