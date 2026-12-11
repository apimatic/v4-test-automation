## DELETE /shapes/resources/{id}

```java
try {
    client.shapes().shapesDelete(
            ShapesDeleteRequest.builder()
                    .id("AUTHORED-id")
                    .body(Simple.builder()
                            .a("AUTHORED-delete")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## GET /examples/header-path/{p}

<!-- field: h1 -->

```
try {
    client.examples().examplesHeaderPath(
            ExamplesHeaderPathRequest.builder()
                    .p("AUTHORED-p1")
                    .h("AUTHORED-h1")
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

<!-- field: h2 -->

```
try {
    client.examples().examplesHeaderPath(
            ExamplesHeaderPathRequest.builder()
                    .p("AUTHORED-p1")
                    .h("AUTHORED-h2")
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## GET /params/no-example/{pathNoEx}

```java
try {
    client.params().paramsNoExample(
            ParamsNoExampleRequest.builder()
                    .pathNoEx("some example string")
                    .qReq("some example string")
                    .hReq("some example string")
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## GET /params/with-example/{pathEx}

```java
try {
    client.params().paramsWithExample(
            ParamsWithExampleRequest.builder()
                    .pathEx("AUTHORED-path")
                    .qReqEx("AUTHORED-query")
                    .qSchemaEx("AUTHORED-schema-ex")
                    .hReqEx("AUTHORED-header")
                    .qOptEx("AUTHORED-optional")
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## GET /query-styles

```java
try {
    client.params().queryStyles(
            QueryStylesRequest.builder()
                    .formExplode(Arrays.asList(
                            "AUTHORED-fe1",
                            "AUTHORED-fe2"))
                    .formNoExplode(Arrays.asList(
                            "AUTHORED-fn1",
                            "AUTHORED-fn2"))
                    .deep(DeepFilter.builder()
                            .from("AUTHORED-from")
                            .to("AUTHORED-to")
                            .build())
                    .pipe(Arrays.asList(
                            "AUTHORED-p1",
                            "AUTHORED-p2"))
                    .space(Arrays.asList(
                            "AUTHORED-s1",
                            "AUTHORED-s2"))
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## PATCH /shapes/resources/{id}

```java
try {
    client.shapes().shapesPatch(
            ShapesPatchRequest.builder()
                    .id("AUTHORED-id")
                    .body(Simple.builder()
                            .a("AUTHORED-patch")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /body/b02-optional-missing

```java
try {
    client.body().b02OptionalMissing(
            B02OptionalMissingRequest.builder()
                    .body(RequiredAndOptional.builder()
                            .a("AUTHORED-a")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /body/b03-extra-key

```java
try {
    client.body().b03ExtraKey(
            B03ExtraKeyRequest.builder()
                    .body(Simple.builder()
                            .a("AUTHORED-a")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /body/b05-enum-not-member

```java
try {
    client.body().b05EnumNotMember(
            B05EnumNotMemberRequest.builder()
                    .body(EnumHolder.builder()
                            .value(StrEnum.FIRST_MEMBER)
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /body/b06-enum-case

```java
try {
    client.body().b06EnumCase(
            B06EnumCaseRequest.builder()
                    .body(EnumHolder.builder()
                            .value(StrEnum.FIRST_MEMBER)
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /body/b07-number-as-string

```java
try {
    client.body().b07NumberAsString(
            B07NumberAsStringRequest.builder()
                    .body(IntHolder.builder()
                            .value(7)
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /body/b08-boolean-as-string

```java
try {
    client.body().b08BooleanAsString(
            B08BooleanAsStringRequest.builder()
                    .body(BoolHolder.builder()
                            .value(false)
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /body/b09-string-as-number

```java
try {
    client.body().b09StringAsNumber(
            B09StringAsNumberRequest.builder()
                    .body(StringHolder.builder()
                            .value("864508030147323")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /body/b10-datetime-no-tz

```java
try {
    client.body().b10DatetimeNoTz(
            B10DatetimeNoTzRequest.builder()
                    .body(DateTimeHolder.builder()
                            .value(OffsetDateTime.parse(
                                    "2026-05-01T10:15:30Z"))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /body/b14-array-given-scalar

```java
try {
    client.body().b14ArrayGivenScalar(
            B14ArrayGivenScalarRequest.builder()
                    .body(ArrayHolder.builder()
                            .value(Arrays.asList(
                                    "AUTHORED-x"))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /body/b15-map-given-scalar

```java
try {
    client.body().b15MapGivenScalar(
            B15MapGivenScalarRequest.builder()
                    .body(MapHolder.builder()
                            .value(Collections.singletonMap(
                                    "key",
                                    "some example string"))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /examples/different-names

<!-- field: b1 -->

```
try {
    client.examples().examplesDifferentNames(
            ExamplesDifferentNamesRequest.builder()
                    .q("AUTHORED-q1")
                    .body(Simple.builder()
                            .a("AUTHORED-b1")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

<!-- field: b2 -->

```
try {
    client.examples().examplesDifferentNames(
            ExamplesDifferentNamesRequest.builder()
                    .q("AUTHORED-q1")
                    .body(Simple.builder()
                            .a("AUTHORED-b2")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /examples/query-only

<!-- field: q1 -->

```
try {
    client.examples().examplesQueryOnly(
            ExamplesQueryOnlyRequest.builder()
                    .q("AUTHORED-q1")
                    .body(Simple.builder()
                            .a("some example string")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

<!-- field: q2 -->

```
try {
    client.examples().examplesQueryOnly(
            ExamplesQueryOnlyRequest.builder()
                    .q("AUTHORED-q2")
                    .body(Simple.builder()
                            .a("some example string")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /examples/ref

<!-- field: ref-case -->

```
try {
    client.examples().examplesRef(
            ExamplesRefRequest.builder()
                    .body(Simple.builder()
                            .a("AUTHORED-ref")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /examples/same-names

<!-- field: first-case -->

```
try {
    client.examples().examplesSameNames(
            ExamplesSameNamesRequest.builder()
                    .q("AUTHORED-q-first")
                    .body(Simple.builder()
                            .a("AUTHORED-body-first")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

<!-- field: second-case -->

```
try {
    client.examples().examplesSameNames(
            ExamplesSameNamesRequest.builder()
                    .q("AUTHORED-q-second")
                    .body(Simple.builder()
                            .a("AUTHORED-body-second")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /examples/single

```java
try {
    client.examples().examplesSingle(
            ExamplesSingleRequest.builder()
                    .body(Simple.builder()
                            .a("AUTHORED-single")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /examples/two-named

<!-- field: first-case -->

```
try {
    client.examples().examplesTwoNamed(
            ExamplesTwoNamedRequest.builder()
                    .body(Simple.builder()
                            .a("AUTHORED-first")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

<!-- field: second-case -->

```
try {
    client.examples().examplesTwoNamed(
            ExamplesTwoNamedRequest.builder()
                    .body(Simple.builder()
                            .a("AUTHORED-second")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /media/binary

```java
try {
    client.media().mediaBinary(
            MediaBinaryRequest.builder()
                    .body(
                            BinaryContent.builder(
                                            "some example content".getBytes())
                                    .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /media/form

```java
try {
    client.media().mediaForm(
            MediaFormRequest.builder()
                    .a("AUTHORED-form-a")
                    .b("some example string")
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /media/multipart

```java
try {
    client.media().mediaMultipart(
            MediaMultipartRequest.builder()
                    .note("AUTHORED-note")
                    .upload(
                            BinaryContent.builder(
                                            "some example content".getBytes())
                                    .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /media/text

```java
try {
    client.media().mediaText(
            MediaTextRequest.builder()
                    .body("AUTHORED-text")
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /shapes/array-body

```java
try {
    client.shapes().shapesArrayBody(
            ShapesArrayBodyRequest.builder()
                    .body(Arrays.asList(
                            Simple.builder()
                                    .a("AUTHORED-item-1")
                                    .build(),
                            Simple.builder()
                                    .a("AUTHORED-item-2")
                                    .build()))
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /shapes/optional-body

```java
try {
    client.shapes().shapesOptionalBody(
            ShapesOptionalBodyRequest.builder().build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /shapes/union-body

```java
try {
    client.shapes().shapesUnionBody(
            ShapesUnionBodyOperationRequest.builder()
                    .body(ShapesUnionBodyRequest.ofOptionB(
                            OptionB.builder()
                                    .y("AUTHORED-root-y")
                                    .build()))
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /types/no-example

```java
try {
    client.types().typesNoExample(
            TypesNoExampleRequest.builder()
                    .body(AllTypes.builder()
                            .str("some example string")
                            .password(
                                    "some example password")
                            .email("user@example.com")
                            .uri(URI.create(
                                    "https://example.com"))
                            .uriRef(URI.create(
                                    "/path/to/resource"))
                            .ipv4("192.0.2.1")
                            .ipv6("2001:db8::1")
                            .hostname("example.com")
                            .uuid(UUID.fromString(
                                    "00000000-0000-0000-0000-000000000000"))
                            .int32(1)
                            .int64(1L)
                            .double_(1.5)
                            .bool(true)
                            .date(LocalDate.parse(
                                    "2024-01-15"))
                            .dateTime(OffsetDateTime.parse(
                                    "2024-01-15T09:30:00Z"))
                            .strEnum(StrEnum.FIRST_MEMBER)
                            .intEnum(IntEnum2.VALUE_10)
                            .strArray(Arrays.asList(
                                    "some example string"))
                            .strMap(
                                    Collections.singletonMap(
                                            "key",
                                            "some example string"))
                            .nested(Nested.builder()
                                    .req(
                                            "some example string")
                                    .build())
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /types/with-example

```java
try {
    client.types().typesWithExample(
            TypesWithExampleRequest.builder()
                    .body(AllTypes.builder()
                            .str("AUTHORED-string")
                            .password("AUTHORED-password")
                            .email("authored@example.org")
                            .uri(URI.create(
                                    "https://authored.example.org/x"))
                            .uriRef(URI.create(
                                    "/authored/path"))
                            .ipv4("198.51.100.7")
                            .ipv6("2001:db8::7")
                            .hostname(
                                    "authored.example.org")
                            .uuid(UUID.fromString(
                                    "11111111-2222-3333-4444-555555555555"))
                            .int32(42)
                            .int64(4294967296L)
                            .double_(42.5)
                            .bool(false)
                            .date(LocalDate.parse(
                                    "2026-05-01"))
                            .dateTime(OffsetDateTime.parse(
                                    "2026-05-01T10:15:30Z"))
                            .strEnum(StrEnum.SECOND_MEMBER)
                            .intEnum(IntEnum2.VALUE_20)
                            .strArray(Arrays.asList(
                                    "AUTHORED-a",
                                    "AUTHORED-b"))
                            .strMap(
                                    Collections.singletonMap(
                                            "k1",
                                            "AUTHORED-1"))
                            .nested(Nested.builder()
                                    .req(
                                            "AUTHORED-nested-req")
                                    .opt(
                                            "AUTHORED-nested-opt")
                                    .build())
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /unions/u01-discriminator-second

```java
try {
    client.unions().u01DiscriminatorSecond(
            U01DiscriminatorSecondRequest.builder()
                    .body(PetHolder.builder()
                            .pet(Pet.ofDog(
                                    Dog.builder()
                                            .petType("dog")
                                            .bark(
                                                    "AUTHORED-woof")
                                            .build()))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /unions/u02-discriminator-missing

```java
try {
    client.unions().u02DiscriminatorMissing(
            U02DiscriminatorMissingRequest.builder()
                    .body(PetHolder.builder()
                            .pet(Pet.ofCat(
                                    Cat.builder()
                                            .petType("cat")
                                            .build()))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /unions/u03-discriminator-unknown

```java
try {
    client.unions().u03DiscriminatorUnknown(
            U03DiscriminatorUnknownRequest.builder()
                    .body(PetHolder.builder()
                            .pet(Pet.ofCat(
                                    Cat.builder()
                                            .petType("cat")
                                            .build()))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /unions/u04-oneof-fits-second

```java
try {
    client.unions().u04OneofFitsSecond(
            U04OneofFitsSecondRequest.builder()
                    .body(OneOfHolder.builder()
                            .value(Value.ofOptionB(
                                    OptionB.builder()
                                            .y("AUTHORED-y")
                                            .build()))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /unions/u06-oneof-no-example

```java
try {
    client.unions().u06OneofNoExample(
            U06OneofNoExampleRequest.builder()
                    .body(OneOfHolder.builder()
                            .value(Value.ofOptionA(
                                    OptionA.builder()
                                            .x(
                                                    "some example string")
                                            .build()))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /unions/u07-anyof-fits-second

```java
try {
    client.unions().u07AnyofFitsSecond(
            U07AnyofFitsSecondRequest.builder()
                    .body(AnyOfHolder.builder()
                            .value(
                                    ValueAnyOfHolder.ofOptionB(
                                            OptionB.builder()
                                                    .y(
                                                            "AUTHORED-y")
                                                    .build()))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /unions/u08-anyof-no-example

```java
try {
    client.unions().u08AnyofNoExample(
            U08AnyofNoExampleRequest.builder()
                    .body(AnyOfHolder.builder()
                            .value(
                                    ValueAnyOfHolder.ofOptionA(
                                            OptionA.builder()
                                                    .x(
                                                            "some example string")
                                                    .build()))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /unions/u09-allof

```java
try {
    client.unions().u09Allof(
            U09AllofRequest.builder()
                    .body(Combined.builder()
                            .id("AUTHORED-id")
                            .name("AUTHORED-name")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /unions/u10-allof-duplicate

```java
try {
    client.unions().u10AllofDuplicate(
            U10AllofDuplicateRequest.builder()
                    .body(CombinedDuplicate.builder()
                            .v("AUTHORED-v")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## PUT /shapes/resources/{id}

```java
try {
    client.shapes().shapesPut(
            ShapesPutRequest.builder()
                    .id("AUTHORED-id")
                    .body(Simple.builder()
                            .a("AUTHORED-put")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```
