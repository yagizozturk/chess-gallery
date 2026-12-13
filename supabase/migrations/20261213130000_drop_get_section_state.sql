-- get_section_state is gone: since the single map (008) the app reads every
-- section from get_journey, and the tests now check get_journey on its own.
-- private.section_state_json stays: get_journey and guess_painting use it.

drop function public.get_section_state(uuid, text);
drop function private.section_state_with_chapters(uuid);
