import { createFileRoute } from "@tanstack/react-router";
import { SkvozApp } from "@/components/skvoz-app";

export const Route = createFileRoute("/")({ component: SkvozApp });
