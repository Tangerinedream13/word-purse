import { useState } from "react"
import { Box, Container, Text, Flex, Input } from "@chakra-ui/react"
import { getAdminKey, setAdminKey, clearAdminKey } from "../api/words"
import { C, SERIF } from "../components/tokens"
import { Eyebrow, Ornament, LuxButton, Monogram } from "../components/ui"

// Unlisted page for the site owner: stores the admin key in this browser so
// every word shows an Edit button. The server checks the key on each save.
export default function AdminPage() {
  const [saved, setSaved] = useState(Boolean(getAdminKey()))
  const [key, setKey] = useState("")

  function handleSave(e) {
    e.preventDefault()
    if (!key.trim()) return
    setAdminKey(key.trim())
    setKey("")
    setSaved(true)
  }

  function handleForget() {
    clearAdminKey()
    setSaved(false)
  }

  return (
    <Box bg={`linear-gradient(180deg, ${C.sand} 0%, ${C.cream} 70%)`}>
      <Container maxW="560px" px={5} py={{ base: 16, md: 24 }}>
        <Box
          className="stitched fade-up"
          position="relative"
          bg={C.ivory}
          border={`1px solid ${C.line}`}
          boxShadow="0 24px 50px rgba(44,24,16,0.08)"
          px={{ base: 8, md: 12 }}
          py={{ base: 12, md: 14 }}
          textAlign="center"
        >
          <Box display="inline-block"><Monogram size={58} /></Box>
          <Eyebrow mt={6}>The Owner&rsquo;s Clasp</Eyebrow>
          <Text as="h1" fontFamily={SERIF} fontSize={{ base: "2.2rem", md: "2.6rem" }} color={C.choc} mt={3}>
            Admin <em>Key</em>
          </Text>
          <Ornament my={6} width="70px" />
          <Text fontSize="0.95rem" lineHeight="1.8" color={C.cognac} mb={9}>
            With your admin key saved in this browser, every word in the purse gets an Edit link.
          </Text>

          {saved ? (
            <>
              <Text fontFamily={SERIF} fontStyle="italic" fontSize="1.15rem" color={C.choc} mb={8}>
                ✦ Your key is saved in this browser.
              </Text>
              <Flex gap={4} justify="center" wrap="wrap">
                <LuxButton variant="outline" onClick={handleForget}>Forget Key</LuxButton>
                <LuxButton to="/">Back to the Purse</LuxButton>
              </Flex>
            </>
          ) : (
            <Box as="form" onSubmit={handleSave}>
              <Input
                type="password"
                value={key}
                onChange={e => setKey(e.target.value)}
                placeholder="Paste your admin key"
                aria-label="Admin key"
                autoComplete="off"
                h="52px"
                textAlign="center"
                bg={C.cream}
                border={`1px solid ${C.line}`}
                borderRadius="0"
                color={C.choc}
                _placeholder={{ color: C.cognac, opacity: 0.5 }}
                _focus={{ outline: "none", borderColor: C.gold, boxShadow: "0 0 0 3px rgba(201,168,76,0.18)" }}
              />
              <LuxButton type="submit" mt={6} w="100%">Save Key</LuxButton>
            </Box>
          )}
        </Box>
      </Container>
    </Box>
  )
}
