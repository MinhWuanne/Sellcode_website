# Theme Package Studio

Theme Packages describe presentation only. They do not install, remove, or change business Features.

## Manifest contract (schema v1)

- `schemaVersion`: currently `1`.
- `tokens`: brand colors, typography, spacing, radii, and card shadows.
- `layouts`: header, navigation, and footer layout choices.
- `components`: visual variants for buttons, product cards, forms, and badges.
- `pageTemplates`: available page templates. `home`, `catalog`, and `product` are required; other storefront templates are optional.
- `assets`: optional HTTPS URLs for logo, banner, and font resources.
- `compatibility`: minimum Theme System version and supported project types. The project types must match the Theme catalog metadata.

## Lifecycle

1. Create a Theme Package as DRAFT. The API supplies a complete schema-v1 starter manifest.
2. Open **Mở Studio** from Admin → Theme Manager.
3. Configure Design Tokens, Layout & Components, Page Templates, and Assets.
4. Save. The browser validates the manifest for immediate feedback; the API independently validates it before persistence.
5. A Super Admin can publish only when the manifest is valid and compatibility metadata matches the Theme.

Legacy Themes with an empty or incomplete manifest remain readable. Open them in Studio to initialize the schema-v1 defaults, adjust the design, and save before publishing or re-publishing.

## Scope note

The current Studio includes a style-token preview and structured manifest editor. It does not yet render every page template as a full working storefront. The manifest is the contract that the future storefront renderer will consume.
