import { useState, useEffect } from "react"
import { Box, Container, Text, Flex, Input, Textarea, Stack, Grid, Spinner } from "@chakra-ui/react"
import { useNavigate, useParams } from "react-router-dom"
import { createWord, updateWord, getWord, canEdit } from "../api/words"
import { LIMITS } from "../api/limits"
import PurseIllustration from "../components/PurseIllustration"
import { C, SERIF } from "../components/tokens"
import { Eyebrow, Ornament, LuxButton, TextLink, CenteredMessage } from "../components/ui"

function Field({ label, hint, required, value, max, children }) {
  const near = max && value.length > max * 0.85
  return (
    <Box as="label" display="block">
      <Flex align="baseline" gap={1.5} mb={1.5}>
        <Eyebrow color={C.saddle} fontSize="0.66rem">{label}</Eyebrow>
        {required && <Text fontSize="0.8rem" color={C.orange} lineHeight="1">*</Text>}
        {max && (
          <Text ml="auto" fontSize="0.72rem" color={near ? C.orange : C.cognac} opacity={near ? 1 : 0.6} aria-live="polite">
            {value.length} / {max}
          </Text>
        )}
      </Flex>
      {hint && (
        <Text fontFamily={SERIF} fontStyle="italic" fontSize="0.92rem" color={C.cognac} mb={3}>
          {hint}
        </Text>
      )}
      {children}
    </Box>
  )
}

const inputStyle = {
  bg: C.cream,
  border: `1px solid ${C.line}`,
  borderRadius: "0",
  px: 4,
  fontSize: "1rem",
  color: C.choc,
  _placeholder: { color: C.cognac, opacity: 0.5 },
  _hover: { borderColor: C.gold },
  _focus: { outline: "none", bg: C.ivory, borderColor: C.gold, boxShadow: "0 0 0 3px rgba(201,168,76,0.18)" },
  transition: "all 0.25s",
}

const HOUSE_RULES = [
  ["Make it yours", "Invented by you, not borrowed from the dictionary."],
  ["Keep it classy", "Cheeky is welcome. Crude is not."],
  ["Show it off", "A great sentence is what sells a word."],
]

const EMPTY_FORM = {
  term: "",
  pronunciation: "",
  definition: "",
  example_sentence: "",
  origin_story: "",
  submitted_by: "",
}

// Shared by /add (new word) and /words/:id/edit (edit an existing word).
export default function AddWordPage() {
  const navigate = useNavigate()
  const { id } = useParams()
  const isEdit = Boolean(id)
  const allowed = !isEdit || canEdit(id)

  const [form, setForm] = useState(EMPTY_FORM)
  const [loadedId, setLoadedId] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!isEdit || !allowed) return
    let ignore = false
    getWord(id)
      .then(w => {
        if (ignore) return
        setForm({
          term: w.term,
          pronunciation: w.pronunciation || "",
          definition: w.definition,
          example_sentence: w.example_sentence,
          origin_story: w.origin_story,
          submitted_by: w.submitted_by,
        })
        setLoadedId(id)
      })
      .catch(e => { if (!ignore) setLoadError(e.message) })
    return () => { ignore = true }
  }, [id, isEdit, allowed])

  function update(key, value) {
    setForm(f => ({ ...f, [key]: value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const word = isEdit ? await updateWord(id, form) : await createWord(form)
      navigate(`/words/${word.id}`)
    } catch (e) {
      setError(e.message)
      setSubmitting(false)
    }
  }

  if (isEdit && loadError) {
    return (
      <CenteredMessage title="This word has gone missing from the purse.">
        <LuxButton to="/">Back to the Collection</LuxButton>
      </CenteredMessage>
    )
  }

  if (isEdit && !allowed) {
    return (
      <CenteredMessage title="This word isn't yours to edit." body="Words can only be edited from the browser they were added in.">
        <LuxButton to={`/words/${id}`}>Back to the Word</LuxButton>
      </CenteredMessage>
    )
  }

  if (isEdit && loadedId !== id) {
    return (
      <Flex justify="center" align="center" minH="60vh">
        <Spinner size="xl" color={C.orange} />
      </Flex>
    )
  }

  return (
    <Box bg={`linear-gradient(180deg, ${C.sand} 0%, ${C.cream} 55%)`}>
      <Container maxW="1200px" px={{ base: 5, md: 8 }} py={{ base: 10, md: 16 }}>
        <Grid templateColumns={{ base: "1fr", lg: "390px 1fr" }} gap={{ base: 8, lg: 12 }} alignItems="start">
          {/* Side panel */}
          <Box
            className="stitched-dark fade-up"
            position={{ base: "relative", lg: "sticky" }}
            top={{ lg: "130px" }}
            bg="linear-gradient(160deg, #43281B 0%, #2C1810 55%, #1E110B 100%)"
            color={C.cream}
            px={{ base: 8, md: 10 }}
            py={{ base: 12, md: 14 }}
            textAlign="center"
            boxShadow="0 30px 60px rgba(44,24,16,0.25)"
          >
            <Eyebrow>{isEdit ? "Back in the Purse" : "Add to the Purse"}</Eyebrow>
            <Text as="h1" fontFamily={SERIF} fontSize={{ base: "2.3rem", md: "2.7rem" }} lineHeight="1.1" mt={4}>
              {isEdit ? <>Polish Your <em>Word</em></> : <>Coin a New <em>Word</em></>}
            </Text>
            <Ornament my={7} width="70px" />
            <Box w="150px" mx="auto" mb={7}>
              <PurseIllustration size="100%" />
            </Box>
            <Text fontSize="0.95rem" lineHeight="1.8" color="rgba(250,246,238,0.78)">
              {isEdit
                ? "Tweak the definition, sharpen the sentence, fix that typo."
                : "Give your invented word a proper home. Fill in what you know; we'll keep it safe."}
            </Text>

            {!isEdit && (
              <Stack gap={5} mt={10} pt={8} borderTop="1px solid rgba(201,168,76,0.3)" textAlign="left">
                {HOUSE_RULES.map(([title, body]) => (
                  <Flex key={title} gap={3}>
                    <Text color={C.gold} fontSize="0.8rem" mt="3px">✦</Text>
                    <Box>
                      <Text fontFamily={SERIF} fontStyle="italic" fontSize="1.05rem" color={C.cream}>{title}</Text>
                      <Text fontSize="0.85rem" color="rgba(250,246,238,0.65)" mt={0.5}>{body}</Text>
                    </Box>
                  </Flex>
                ))}
              </Stack>
            )}
          </Box>

          {/* Form */}
          <Box
            as="form"
            onSubmit={handleSubmit}
            className="stitched fade-up-2"
            position="relative"
            bg={C.ivory}
            border={`1px solid ${C.line}`}
            boxShadow="0 24px 50px rgba(44,24,16,0.08)"
            px={{ base: 7, md: 14 }}
            py={{ base: 10, md: 14 }}
          >
            <Stack gap={9}>
              <Field label="The Word" value={form.term} max={LIMITS.term} required hint="Your invented term. Make it unforgettable.">
                <Input
                  value={form.term}
                  onChange={e => update("term", e.target.value)}
                  maxLength={LIMITS.term}
                  placeholder="e.g. vellichor"
                  required
                  h="62px"
                  {...inputStyle}
                  fontFamily={SERIF}
                  fontSize="1.5rem"
                  fontWeight="700"
                />
              </Field>

              <Field label="How to Say It" value={form.pronunciation} max={LIMITS.pronunciation} hint="Spell it the way it sounds. Capitals for the stressed part, if it helps. (optional)">
                <Input
                  value={form.pronunciation}
                  onChange={e => update("pronunciation", e.target.value)}
                  maxLength={LIMITS.pronunciation}
                  placeholder="e.g. VEL-ih-kor"
                  h="52px"
                  {...inputStyle}
                  fontFamily={SERIF}
                  fontStyle="italic"
                  fontSize="1.1rem"
                />
              </Field>

              <Field label="Definition" value={form.definition} max={LIMITS.definition} required hint="What does it mean? Be specific, poetic, or both.">
                <Textarea
                  value={form.definition}
                  onChange={e => update("definition", e.target.value)}
                  maxLength={LIMITS.definition}
                  placeholder="The strange wistfulness of used bookshops…"
                  required
                  rows={4}
                  resize="vertical"
                  py={3}
                  lineHeight="1.7"
                  {...inputStyle}
                />
              </Field>

              <Field label="Use It in a Sentence" value={form.example_sentence} max={LIMITS.example_sentence} hint="Show the word living in the wild.">
                <Textarea
                  value={form.example_sentence}
                  onChange={e => update("example_sentence", e.target.value)}
                  maxLength={LIMITS.example_sentence}
                  placeholder="She felt a deep vellichor in the dusty aisles of the bookshop."
                  rows={3}
                  resize="vertical"
                  py={3}
                  lineHeight="1.7"
                  {...inputStyle}
                  fontFamily={SERIF}
                  fontStyle="italic"
                  fontSize="1.05rem"
                />
              </Field>

              <Field label="Origin Story" value={form.origin_story} max={LIMITS.origin_story} hint="How did this word come to you? (optional)">
                <Textarea
                  value={form.origin_story}
                  onChange={e => update("origin_story", e.target.value)}
                  maxLength={LIMITS.origin_story}
                  placeholder="Coined on a rainy afternoon when no existing word would do…"
                  rows={3}
                  resize="vertical"
                  py={3}
                  lineHeight="1.7"
                  {...inputStyle}
                />
              </Field>

              <Field label="Your Name" value={form.submitted_by} max={LIMITS.submitted_by} required hint="Who gets credit for this gem?">
                <Input
                  value={form.submitted_by}
                  onChange={e => update("submitted_by", e.target.value)}
                  maxLength={LIMITS.submitted_by}
                  placeholder="e.g. Margaux"
                  required
                  h="52px"
                  {...inputStyle}
                />
              </Field>

              {error && (
                <Box bg="#FFF4E6" borderLeft={`3px solid ${C.orange}`} px={5} py={4}>
                  <Text fontSize="0.92rem" color="#B05600">{error}</Text>
                </Box>
              )}

              <Flex
                gap={8}
                justify="flex-end"
                align="center"
                pt={8}
                borderTop={`1px solid ${C.line}`}
                wrap="wrap"
              >
                <TextLink to={isEdit ? `/words/${id}` : "/"} color={C.cognac}>Cancel</TextLink>
                <LuxButton type="submit" disabled={submitting}>
                  {isEdit
                    ? (submitting ? "Saving…" : "Save Changes")
                    : (submitting ? "Adding…" : "Add to the Purse")}
                </LuxButton>
              </Flex>
            </Stack>
          </Box>
        </Grid>
      </Container>
    </Box>
  )
}
