import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from './services/supabase.service';

export const authGuard: CanActivateFn = async (_route, state) => {
  const supabaseService = inject(SupabaseService);
  const router = inject(Router);

  if (await supabaseService.isLoggedIn()) return true;

  // Come back to the requested page after logging in (e.g. a scanned check-in QR code).
  return router.createUrlTree(['/login'], { queryParams: { redirect: state.url } });
};
