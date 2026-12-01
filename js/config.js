/* Live Supabase project for LEAP. Leave both values blank to run demo-only. */
window.LEAP_SUPABASE_CONFIG = {
  url: 'https://lclknbtkvsxokdvkwyje.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxjbGtuYnRrdnN4b2tkdmt3eWplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU0Mjk4NzgsImV4cCI6MjExMTAwNTg3OH0.t1o8vMTENoSpnc1h7Jpd8psdQA3vkBXjIvm1sGN97sc',
  getAccessToken: () =>
    window.LEAP_SUPABASE_AUTH ? window.LEAP_SUPABASE_AUTH.accessToken() : Promise.resolve(''),
};
