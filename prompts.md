# Development Prompts Notes

## Goal
The goal of this application is to serve as a Network Configuration Change Approval Pack generator, evaluating configuration diffs for security risks.

## Key Prompts Used During Development

1. **Initial Application Setup**:
   "Generate a full-stack React and Express application that serves as a Network Configuration Approval Pack generator. It must compare old and new config files using unified diffs, send them to a Gemini model for security review, and display the analysis."

2. **UI Enhancements & PDF Generation**:
   "Implement an export to PDF feature using `jspdf` and `html-to-image` for the Approval Pack rendering."
   "pdf export is not working and it get stuck after 1 click"
   "still pdf is not exportng. fix it gold standard and cross valiadate it before showing it"
   "Error "PDF generation failed"  "Attempting to parse an unsupported color function \"oklab\"" i am facing this million times. why are so inefficient in fixing this."

3. **Backend Structure**:
   "Create an Express backend (`server.ts`) that handles file uploads via `multer`, caches the diff analysis results, limits requests, and queries the @google/genai module as an AI Review-Agent."

4. **Security Hardening**:
   "Add winston logging, helmet security headers, and rate limiting to the background APIs."

5. **Evaluations**:
   "Can you evaluate against this criteria as well: Ability to ship working code using AI assistants, Hands-on skill in building AI Agents, Hands-on skill in building or consuming MCP, Service / API Integration Capability."
