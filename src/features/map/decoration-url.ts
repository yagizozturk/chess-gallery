import { DECORATIONS_BUCKET } from "@/features/map/decorations";
import { supabase } from "@/lib/supabase";

/** Public URL of a decoration, gate or figure file: no signing, so devices cache it by path. */
export const decorationUrl = (path: string) => supabase.storage.from(DECORATIONS_BUCKET).getPublicUrl(path).data.publicUrl;
