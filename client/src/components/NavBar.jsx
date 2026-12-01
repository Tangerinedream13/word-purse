import { Box, Flex, Text, Container, Grid } from "@chakra-ui/react"
import { Link, NavLink } from "react-router-dom"
import { C, SERIF } from "./tokens"
import { Eyebrow, LuxButton, Monogram } from "./ui"

function NavItem({ to, children }) {
  return (
    <NavLink to={to} end className="lux-link" style={{ textDecoration: "none" }}>
      <Text
        as="span"
        fontSize="0.72rem"
        fontWeight="700"
        letterSpacing="0.24em"
        textTransform="uppercase"
        color={C.saddle}
        _hover={{ color: C.orange }}
        transition="color 0.25s"
      >
        {children}
      </Text>
    </NavLink>
  )
}

export default function NavBar() {
  return (
    <>
      {/* Announcement bar */}
      <Box bg={C.choc} py={2.5} px={4} textAlign="center">
        <Text fontSize={{ base: "0.6rem", md: "0.66rem" }} letterSpacing="0.3em" textTransform="uppercase" color={C.goldLight}>
          The collector&rsquo;s dictionary of invented words
          <Box as="span" color={C.gold} mx={3} display={{ base: "none", sm: "inline" }}>✦</Box>
          <Box as="span" display={{ base: "none", sm: "inline" }}>Free to coin, free to carry</Box>
        </Text>
      </Box>

      {/* Main header */}
      <Box
        as="header"
        position="sticky"
        top="0"
        zIndex="100"
        bg="rgba(250,246,238,0.94)"
        backdropFilter="saturate(1.4) blur(12px)"
        borderBottom={`1px solid ${C.gold}`}
        boxShadow={`0 3px 0 -2px ${C.cream}, 0 4px 0 -2px rgba(201,168,76,0.45), 0 14px 34px rgba(44,24,16,0.06)`}
      >
        <Container maxW="1200px" px={{ base: 5, md: 8 }}>
          <Grid
            templateColumns={{ base: "1fr auto", md: "1fr auto 1fr" }}
            alignItems="center"
            py={{ base: 3, md: 4 }}
            gap={4}
          >
            <Flex display={{ base: "none", md: "flex" }} gap={9} align="center">
              <NavItem to="/">The Collection</NavItem>
              <NavItem to="/add">Coin a Word</NavItem>
            </Flex>

            <Link to="/" style={{ textDecoration: "none" }} aria-label="Word Purse home">
              <Flex direction={{ base: "row", md: "column" }} align="center" gap={{ base: 3, md: 1 }}>
                <Monogram size={38} />
                <Box textAlign={{ base: "left", md: "center" }}>
                  <Text
                    fontFamily={SERIF}
                    fontSize={{ base: "1.15rem", md: "1.45rem" }}
                    fontWeight="400"
                    letterSpacing="0.28em"
                    textTransform="uppercase"
                    color={C.choc}
                    lineHeight="1.2"
                    mr="-0.28em"
                  >
                    Word Purse
                  </Text>
                  <Eyebrow fontSize="0.55rem" letterSpacing="0.36em" color={C.cognac} display={{ base: "none", md: "block" }}>
                    Maison of Invented Words
                  </Eyebrow>
                </Box>
              </Flex>
            </Link>

            <Flex justify="flex-end">
              <LuxButton to="/add" px={{ base: 4, md: 6 }} py="0.8rem" fontSize="0.66rem">
                Coin a Word
              </LuxButton>
            </Flex>
          </Grid>
        </Container>
      </Box>
    </>
  )
}
