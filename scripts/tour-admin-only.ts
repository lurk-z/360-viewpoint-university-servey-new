export function refuseLegacyTourWrite(): void {
  throw new Error('Tour structure is managed in Admin → /admin/tour. Old sync commands no longer write to Supabase.');
}
