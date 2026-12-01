// Shared design pieces for the Birkin-inspired look: buttons, headings, ornaments.
import { Box, Flex, Text, Button } from "@chakra-ui/react"
import { Link } from "react-router-dom"
import { C, SERIF } from "./tokens"

export function Eyebrow({ children, color = C.gold, ...rest }) {
  return (
    <Text
      fontSize="0.7rem"
      fontWeight="700"
      letterSpacing="0.28em"
      textTransform="uppercase"
      color={color}
      {...rest}
    >
      {children}
    </Text>
  )
}

export function Ornament({ color = C.gold, width = "110px", ...rest }) {
  return (
    <Flex align="center" justify="center" gap={3} aria-hidden="true" {...rest}>
      <Box h="1px" w={width} bg={`linear-gradient(90deg, transparent, ${color})`} />
      <Text color={color} fontSize="0.7rem" lineHeight="1">✦</Text>
      <Box h="1px" w={width} bg={`linear-gradient(90deg, ${color}, transparent)`} />
    </Flex>
  )
}

export function SectionTitle({ eyebrow, title, subtitle, light, ...rest }) {
  return (
    <Box textAlign="center" {...rest}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <Text
        as="h2"
        fontFamily={SERIF}
        fontSize={{ base: "2.2rem", md: "2.9rem" }}
        fontWeight="400"
        lineHeight="1.15"
        color={light ? C.cream : C.choc}
        mt={3}
      >
        {title}
      </Text>
      <Ornament mt={5} />
      {subtitle && (
        <Text mt={5} fontSize="0.98rem" color={light ? "rgba(250,246,238,0.75)" : C.cognac}>
          {subtitle}
        </Text>
      )}
    </Box>
  )
}

const BUTTON_BASE = {
  fontWeight: "700",
  fontSize: "0.74rem",
  letterSpacing: "0.22em",
  textTransform: "uppercase",
  borderRadius: "0",
  h: "auto",
  px: 8,
  py: "1.05rem",
  transition: "all 0.3s cubic-bezier(.2,.7,.2,1)",
}

const BUTTON_VARIANTS = {
  // Glossy lacquered orange.
  primary: {
    bg: "linear-gradient(180deg, #F29C3D 0%, #E8841A 52%, #D5731A 100%)",
    color: "white",
    border: "1px solid #C76A12",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.4), 0 8px 20px rgba(204,109,13,0.25)",
    _hover: {
      transform: "translateY(-2px)",
      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.45), 0 14px 30px rgba(204,109,13,0.35)",
      filter: "brightness(1.04)",
    },
  },
  cream: {
    bg: "linear-gradient(180deg, #FFFFFF 0%, #FAF6EE 100%)",
    color: C.choc,
    border: "1px solid rgba(255,255,255,0.8)",
    boxShadow: "0 10px 24px rgba(90,40,5,0.25)",
    _hover: { transform: "translateY(-2px)", boxShadow: "0 16px 32px rgba(90,40,5,0.32)" },
  },
  outline: {
    bg: "transparent",
    color: C.choc,
    border: `1px solid ${C.choc}`,
    _hover: { bg: C.choc, color: C.cream },
  },
  outlineLight: {
    bg: "transparent",
    color: C.cream,
    border: "1px solid rgba(250,246,238,0.75)",
    _hover: { bg: C.cream, color: C.choc, borderColor: C.cream },
  },
}

// A Button that can also be a router link (`to`) or an anchor (`href`).
export function LuxButton({ variant = "primary", to, href, children, ...rest }) {
  const style = { ...BUTTON_BASE, ...BUTTON_VARIANTS[variant] }
  if (to) {
    return (
      <Button asChild {...style} {...rest}>
        <Link to={to}>{children}</Link>
      </Button>
    )
  }
  if (href) {
    return (
      <Button asChild {...style} {...rest}>
        <a href={href}>{children}</a>
      </Button>
    )
  }
  return <Button {...style} {...rest}>{children}</Button>
}

// Small-caps text link with an underline that draws in on hover.
export function TextLink({ to, children, color = C.saddle, ...rest }) {
  return (
    <Link to={to} className="lux-link" style={{ textDecoration: "none" }}>
      <Text
        as="span"
        fontSize="0.72rem"
        fontWeight="700"
        letterSpacing="0.22em"
        textTransform="uppercase"
        color={color}
        _hover={{ color: C.orange }}
        transition="color 0.25s"
        {...rest}
      >
        {children}
      </Text>
    </Link>
  )
}

export function Monogram({ size = 40, light = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ display: "block" }}>
      <circle cx="24" cy="24" r="22.5" fill="none" stroke={C.gold} strokeWidth="1" />
      <circle cx="24" cy="24" r="19.5" fill="none" stroke={C.gold} strokeWidth="0.6" strokeDasharray="1.6 1.6" />
      <text
        x="24"
        y="29.5"
        textAnchor="middle"
        style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: "15px" }}
        fill={light ? C.cream : C.choc}
      >
        WP
      </text>
    </svg>
  )
}

export function CenteredMessage({ title, body, children }) {
  return (
    <Box py={{ base: 20, md: 28 }} px={6} textAlign="center">
      <Box display="inline-block" mb={6}><Monogram size={64} /></Box>
      <Text fontFamily={SERIF} fontSize={{ base: "1.8rem", md: "2.2rem" }} color={C.choc} mb={3}>
        {title}
      </Text>
      {body && <Text fontSize="0.98rem" color={C.cognac} mb={8}>{body}</Text>}
      {children}
    </Box>
  )
}
