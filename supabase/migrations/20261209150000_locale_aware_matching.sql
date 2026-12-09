-- =============================================================================
-- Locale-aware guess matching
--   * Turkish suffix stripping applies only when the guess is compared with a
--     locale 'tr' answer (the guess goes through the same step for that
--     comparison). Other languages keep their words as typed.
--   * The sounds-alike rule (word-by-word Double Metaphone) applies only when
--     comparing with a locale 'en' answer.
-- =============================================================================

-- Base normalization, the same for every language: lower case, accents removed
-- (Turkish letters included), apostrophes dropped, other punctuation to spaces,
-- one leading article removed.
create or replace function private.normalize_answer(p_text text)
returns text
language sql
stable
set search_path = ''
as $$
  select btrim(regexp_replace(
    btrim(regexp_replace(
      regexp_replace(
        lower(extensions.unaccent('extensions.unaccent'::regdictionary, translate(coalesce(p_text, ''), 'ıİ', 'iI'))),
        '[''’‘`´]', '', 'g'),
      '[^a-z0-9]+', ' ', 'g')),
    '^(the|la|le|il|der|die|das|el) ', ''));
$$;

-- Base normalization, then for Turkish (tr, tr-*) the common possessive and
-- genitive endings (-ı -i -u -ü -sı -si -su -sü -nın -nin -in -ın) are dropped
-- from words that keep at least 3 letters ("kızı" → "kiz", "vermeer'in" →
-- "vermeer").
create function private.normalize_answer(p_text text, p_locale text)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_text text := private.normalize_answer(p_text);
  v_word text;
  v_words text[] := '{}'::text[];
begin
  if v_text = '' or split_part(coalesce(p_locale, ''), '-', 1) <> 'tr' then
    return v_text;
  end if;

  foreach v_word in array string_to_array(v_text, ' ') loop
    -- Accents are already gone: nın/nin → nin, sı/si → si, su/sü → su, ın/in → in, ı/i → i, u/ü → u.
    v_words := v_words || regexp_replace(v_word, '^([a-z0-9]{3,}?)(nin|si|su|in|i|u)$', '\1');
  end loop;

  return array_to_string(v_words, ' ');
end;
$$;

drop function private.answer_matches(text, text);
drop function private.text_similar(text, text);

-- Same name, allowing for typos (both arguments normalized for p_locale):
-- exact, trigram similarity >= 0.8, Levenshtein <= max(1, length / 6); for
-- English (en, en-*) also the same number of words with each pair starting
-- alike and sounding alike (Double Metaphone).
create function private.text_similar(p_input text, p_answer text, p_locale text)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  v_in text[];
  v_ans text[];
begin
  if coalesce(p_input, '') = '' or coalesce(p_answer, '') = '' then
    return false;
  end if;

  if p_input = p_answer
     or extensions.similarity(p_input, p_answer) >= 0.8
     or extensions.levenshtein(p_input, p_answer) <= greatest(1, char_length(p_answer) / 6) then
    return true;
  end if;

  if split_part(coalesce(p_locale, ''), '-', 1) <> 'en' then
    return false;
  end if;

  v_in := string_to_array(p_input, ' ');
  v_ans := string_to_array(p_answer, ' ');
  if cardinality(v_in) <> cardinality(v_ans) then
    return false;
  end if;

  for i in 1 .. cardinality(v_ans) loop
    if left(v_in[i], 1) <> left(v_ans[i], 1)
       or extensions.dmetaphone(v_in[i]) <> extensions.dmetaphone(v_ans[i])
       or extensions.dmetaphone(v_ans[i]) = '' then
      return false;
    end if;
  end loop;

  return true;
end;
$$;

-- An accepted answer: similar to the whole guess, or found whole inside it
-- ("johannes vermeer girl with a pearl earring").
create function private.answer_matches(p_input text, p_answer text, p_locale text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(p_input, '') <> '' and coalesce(p_answer, '') <> '' and (
    private.text_similar(p_input, p_answer, p_locale)
    or position(' ' || p_answer || ' ' in ' ' || p_input || ' ') > 0
  );
$$;

-- The guess without the artist's name words (3+ letters), both normalized the same way.
create function private.strip_artist(p_input text, p_artist text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_stripped text := ' ' || coalesce(p_input, '') || ' ';
  v_token text;
begin
  for v_token in select t from regexp_split_to_table(coalesce(p_artist, ''), ' ') as t loop
    if char_length(v_token) >= 3 then
      v_stripped := replace(v_stripped, ' ' || v_token || ' ', ' ');
    end if;
  end loop;
  return btrim(regexp_replace(v_stripped, '\s+', ' ', 'g'));
end;
$$;

-- The painting's name, possibly with other words around it. Each answer is
-- compared in its own language's normalization. The artist's name alone (or
-- anything similar to it) is never correct, in any of the answers' languages.
create or replace function private.guess_matches_painting(p_painting_id uuid, p_input text)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  v_artist_raw text;
  v_locale text;
  v_input text;
  v_artist text;
begin
  if private.normalize_answer(p_input) = '' then
    return false;
  end if;

  select p.artist into v_artist_raw from public.paintings p where p.id = p_painting_id;

  -- Artist only? Checked first, for every language the answers use.
  for v_locale in
    select distinct a.locale from public.painting_answers a where a.painting_id = p_painting_id
  loop
    v_input := private.normalize_answer(p_input, v_locale);
    v_artist := private.normalize_answer(v_artist_raw, v_locale);
    if v_input = ''
       or (v_artist <> '' and private.text_similar(v_input, v_artist, v_locale))
       or private.strip_artist(v_input, v_artist) = '' then
      return false;
    end if;
  end loop;

  return exists (
    select 1
    from public.painting_answers a
    cross join lateral (
      select
        private.normalize_answer(p_input, a.locale) as input,
        private.normalize_answer(a.answer, a.locale) as answer,
        private.normalize_answer(v_artist_raw, a.locale) as artist
    ) n
    where a.painting_id = p_painting_id
      and (private.answer_matches(n.input, n.answer, a.locale)
           or private.answer_matches(private.strip_artist(n.input, n.artist), n.answer, a.locale))
  );
end;
$$;

revoke all on function private.normalize_answer(text, text) from public;
revoke all on function private.text_similar(text, text, text) from public;
revoke all on function private.answer_matches(text, text, text) from public;
revoke all on function private.strip_artist(text, text) from public;
