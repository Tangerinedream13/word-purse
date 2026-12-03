import { Box, Input } from "@chakra-ui/react"
import { C, SERIF } from "./tokens"
import { LIMITS } from "../api/limits"

export default function SearchBar({ value, onChange, placeholder = "Search the purse…" }) {
  return (
    <Box position="relative" w="100%">
      <Box
        position="absolute"
        left="2px"
        top="50%"
        transform="translateY(-50%)"
        color={C.gold}
        pointerEvents="none"
        zIndex="1"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.6-3.6" strokeLinecap="round" />
        </svg>
      </Box>
      <Input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label="Search words"
        maxLength={LIMITS.search}
        pl="34px"
        pr="4px"
        h="54px"
        bg="transparent"
        border="none"
        borderBottom={`1px solid ${C.gold}`}
        borderRadius="0"
        fontFamily={SERIF}
        fontStyle="italic"
        fontSize="1.15rem"
        color={C.choc}
        _placeholder={{ color: C.cognac, opacity: 0.6 }}
        _focus={{ outline: "none", borderBottomColor: C.orange, boxShadow: `0 1px 0 0 ${C.orange}` }}
        transition="border-color 0.25s, box-shadow 0.25s"
      />
    </Box>
  )
}
