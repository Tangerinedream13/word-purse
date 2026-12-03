import { useState } from "react"
import { Box, Flex, Text, Textarea, Button } from "@chakra-ui/react"
import { reportWord } from "../api/words"
import { LIMITS } from "../api/limits"
import { C, SERIF } from "./tokens"
import { Eyebrow, LuxButton } from "./ui"

// A quiet "Report this word" link that opens a short form. Reports go to the
// admin's review queue; after several, the word is hidden until reviewed.
export default function ReportWord({ wordId }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [state, setState] = useState("idle") // idle | sending | sent
  const [error, setError] = useState(null)

  async function send(e) {
    e.preventDefault()
    setState("sending")
    setError(null)
    try {
      await reportWord(wordId, reason)
      setState("sent")
    } catch (err) {
      setError(err.message)
      setState("idle")
    }
  }

  if (state === "sent") {
    return (
      <Text mt={8} textAlign="center" fontFamily={SERIF} fontStyle="italic" color={C.cognac}>
        ✦ Thank you. We&rsquo;ll take a look.
      </Text>
    )
  }

  if (!open) {
    return (
      <Flex mt={8} justify="center">
        <Button
          variant="ghost"
          onClick={() => setOpen(true)}
          h="auto"
          p={1}
          fontSize="0.66rem"
          fontWeight="700"
          letterSpacing="0.22em"
          textTransform="uppercase"
          color={C.cognac}
          opacity={0.75}
          _hover={{ opacity: 1, color: C.orange, bg: "transparent" }}
        >
          Report this word
        </Button>
      </Flex>
    )
  }

  return (
    <Box
      as="form"
      onSubmit={send}
      className="stitched"
      position="relative"
      mt={8}
      bg={C.ivory}
      border={`1px solid ${C.line}`}
      px={{ base: 6, md: 8 }}
      py={7}
    >
      <Eyebrow>Report this word</Eyebrow>
      <Text fontSize="0.92rem" color={C.cognac} mt={2} mb={4}>
        Crude, hurtful, or not really invented? Tell us what&rsquo;s wrong (optional).
      </Text>
      <Textarea
        value={reason}
        onChange={e => setReason(e.target.value)}
        maxLength={LIMITS.reason}
        rows={3}
        aria-label="Why are you reporting this word?"
        placeholder="What's wrong with it?"
        bg={C.cream}
        border={`1px solid ${C.line}`}
        borderRadius="0"
        color={C.choc}
        _placeholder={{ color: C.cognac, opacity: 0.5 }}
        _focus={{ outline: "none", borderColor: C.gold, boxShadow: "0 0 0 3px rgba(201,168,76,0.18)" }}
      />
      {error && (
        <Text mt={3} fontSize="0.88rem" color="#B05600">{error}</Text>
      )}
      <Flex mt={5} gap={4} justify="flex-end" align="center">
        <Button
          variant="ghost"
          onClick={() => { setOpen(false); setError(null) }}
          fontSize="0.7rem"
          fontWeight="700"
          letterSpacing="0.2em"
          textTransform="uppercase"
          color={C.cognac}
          _hover={{ color: C.choc, bg: "transparent" }}
        >
          Cancel
        </Button>
        <LuxButton variant="outline" type="submit" disabled={state === "sending"} py="0.8rem">
          {state === "sending" ? "Sending…" : "Send Report"}
        </LuxButton>
      </Flex>
    </Box>
  )
}
