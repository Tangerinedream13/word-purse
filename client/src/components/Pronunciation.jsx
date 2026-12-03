import { useState } from "react"
import { Flex, Text, Button } from "@chakra-ui/react"
import { C, SERIF } from "./tokens"

const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window

// Reads the respelling aloud with the browser's built-in voice (no network).
// Hyphens become pauses: "tuh-pies" is spoken as "tuh pies".
function speak(text, onEnd) {
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text.replace(/[-–·]+/g, " "))
  u.lang = "en-US"
  u.rate = 0.8
  u.onend = onEnd
  u.onerror = onEnd
  window.speechSynthesis.speak(u)
}

// Dictionary-style pronunciation, e.g. "/ tuh-pies /", with an optional
// "Hear it" button. Renders nothing when the word has no pronunciation.
export default function Pronunciation({ text, size = "md", color = C.cognac, withAudio = true, ...rest }) {
  const [speaking, setSpeaking] = useState(false)
  if (!text) return null

  const fontSize = { sm: "0.98rem", md: "1.35rem", lg: "1.6rem" }[size]

  function handleClick(e) {
    e.preventDefault() // inside a card link: don't navigate
    e.stopPropagation()
    setSpeaking(true)
    speak(text, () => setSpeaking(false))
  }

  return (
    <Flex align="center" gap={3} wrap="wrap" {...rest}>
      <Text fontFamily={SERIF} fontStyle="italic" fontSize={fontSize} color={color} lineHeight="1.3">
        <Text as="span" opacity={0.55} mr="0.3em">/</Text>
        {text}
        <Text as="span" opacity={0.55} ml="0.3em">/</Text>
      </Text>
      {withAudio && canSpeak && (
        <Button
          onClick={handleClick}
          aria-label={`Hear how to say it: ${text}`}
          h="30px"
          minW="auto"
          px={3}
          borderRadius="full"
          border="1px solid currentColor"
          bg="transparent"
          color={color}
          opacity={speaking ? 1 : 0.8}
          fontSize="0.64rem"
          fontWeight="700"
          letterSpacing="0.18em"
          textTransform="uppercase"
          _hover={{ opacity: 1, color: C.orange }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            <path d="M18.5 5.5a9 9 0 0 1 0 13" />
          </svg>
          {speaking ? "Playing" : "Hear it"}
        </Button>
      )}
    </Flex>
  )
}
