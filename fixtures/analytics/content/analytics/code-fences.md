---
title: Code Fences
description: One code fence per code_language normalisation class, for the docs_code_copy event.
---

Each fence below is one class of language name the portal normalises before it
reports `code_language`. Keep them in this order: the functional suite copies
them by position.

An alias (`ts` → `typescript`):

```ts
const pet = await client.pets.findPetsByStatus("available");
```

A shell alias (`sh` → `shellscript`):

```sh
curl https://petstore3.swagger.io/api/v3/pet/findByStatus?status=available
```

Already the standard name (`python`):

```python
pets = client.pets.find_pets_by_status("available")
```

No language at all (→ `plaintext`):

```
status=available
```

Don't add a fence with an unknown language or a capitalised one such as
`TypeScript`: the build fails with a Shiki error (an existing issue, not part
of the analytics feature).
