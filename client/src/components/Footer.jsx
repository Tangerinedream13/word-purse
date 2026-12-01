import { Box, Flex, Text, Container, Grid, Stack } from "@chakra-ui/react"
import { C, SERIF } from "./tokens"
import { Eyebrow, Monogram, TextLink } from "./ui"

export default function Footer() {
  return (
    <Box as="footer" bg={C.night} color="rgba(250,246,238,0.68)" borderTop={`1px solid ${C.gold}`}>
      <Container maxW="1200px" px={{ base: 6, md: 8 }} pt={{ base: 14, md: 20 }} pb={10}>
        <Grid templateColumns={{ base: "1fr", md: "2fr 1fr 1fr" }} gap={{ base: 10, md: 14 }}>
          <Box>
            <Flex align="center" gap={3}>
              <Monogram size={46} light />
              <Text fontFamily={SERIF} fontSize="1.25rem" letterSpacing="0.26em" textTransform="uppercase" color={C.cream}>
                Word Purse
              </Text>
            </Flex>
            <Text mt={6} maxW="380px" fontSize="0.92rem" lineHeight="1.85">
              A finely made home for invented words: the ones you coined in the car, over brunch,
              or mid-rally, and simply can&rsquo;t stop using.
            </Text>
          </Box>

          <Box>
            <Eyebrow>The Purse</Eyebrow>
            <Stack gap={4} mt={6} align="flex-start">
              <TextLink to="/" color="rgba(250,246,238,0.8)">The Collection</TextLink>
              <TextLink to="/add" color="rgba(250,246,238,0.8)">Coin a Word</TextLink>
            </Stack>
          </Box>

          <Box>
            <Eyebrow>The House Code</Eyebrow>
            <Stack gap={2} mt={6} fontSize="0.9rem" lineHeight="1.7">
              <Text>✦ Original words only</Text>
              <Text>✦ Clever, never crude</Text>
              <Text>✦ Credit where it&rsquo;s due</Text>
            </Stack>
          </Box>
        </Grid>

        <Box h="1px" bg="rgba(201,168,76,0.22)" mt={{ base: 12, md: 16 }} mb={7} />

        <Flex justify="space-between" wrap="wrap" gap={3}>
          <Eyebrow color="rgba(250,246,238,0.45)" fontSize="0.62rem">
            &copy; {new Date().getFullYear()} Word Purse
          </Eyebrow>
          <Eyebrow color="rgba(250,246,238,0.45)" fontSize="0.62rem">
            Saddle-stitched with care <Box as="span" color={C.gold}>✦</Box>
          </Eyebrow>
        </Flex>
      </Container>
    </Box>
  )
}
