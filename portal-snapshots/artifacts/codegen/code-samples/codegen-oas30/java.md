## POST /case/c1-byte-valid

```java
try {
    client.c1ByteValid(
            C1ByteValidRequest.builder()
                    .body(C1ByteValid.builder()
                            .value("QVVUSE9SRUQ=")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/c2-date-valid

```java
try {
    client.c2DateValid(
            C2DateValidRequest.builder()
                    .body(C2DateValid.builder()
                            .value(LocalDate.parse(
                                    "2026-05-01"))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/c3-array-of-arrays-nested

```java
try {
    client.c3ArrayOfArraysNested(
            C3ArrayOfArraysNestedRequest.builder()
                    .body(C3ArrayOfArraysNested.builder()
                            .value(Arrays.asList(
                                    Arrays.asList(
                                            "AUTHORED-a",
                                            "AUTHORED-b")))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/c4-null-on-nullable

```java
try {
    client.c4NullOnNullable(
            C4NullOnNullableRequest.builder()
                    .body(C4NullOnNullable.builder()
                            .value(null)
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/c5-oneof-match

```java
try {
    client.c5OneofMatch(
            C5OneofMatchRequest.builder()
                    .body(C5OneofMatch.builder()
                            .value(
                                    ValueD6OneofNoMatch.ofString(
                                            "AUTHORED-oneof-string"))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/d1-byte-invalid

```java
try {
    client.d1ByteInvalid(
            D1ByteInvalidRequest.builder()
                    .body(D1ByteInvalid.builder()
                            .value("some example string")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/d2-date-day-first

```java
try {
    client.d2DateDayFirst(
            D2DateDayFirstRequest.builder()
                    .body(D2DateDayFirst.builder()
                            .value(LocalDate.parse(
                                    "2024-01-15"))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/d3-date-impossible

```java
try {
    client.d3DateImpossible(
            D3DateImpossibleRequest.builder()
                    .body(D3DateImpossible.builder()
                            .value(LocalDate.parse(
                                    "2024-01-15"))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/d4-array-of-arrays-flat

```java
try {
    client.d4ArrayOfArraysFlat(
            D4ArrayOfArraysFlatRequest.builder()
                    .body(D4ArrayOfArraysFlat.builder()
                            .value(Arrays.asList(
                                    Arrays.asList(
                                            "some example string")))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/d5-null-on-non-nullable

```java
try {
    client.d5NullOnNonNullable(
            D5NullOnNonNullableRequest.builder()
                    .body(D5NullOnNonNullable.builder()
                            .value("some example string")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/d6-oneof-no-match

```java
try {
    client.d6OneofNoMatch(
            D6OneofNoMatchRequest.builder()
                    .body(D6OneofNoMatch.builder()
                            .value(
                                    ValueD6OneofNoMatch.ofString(
                                            "some example string"))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/d7-nullable-wrong-type

```java
try {
    client.d7NullableWrongType(
            D7NullableWrongTypeRequest.builder()
                    .body(D7NullableWrongType.builder()
                            .value("42")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/k1-map-of-arrays-bad

```java
try {
    client.k1MapOfArraysBad(
            K1MapOfArraysBadRequest.builder()
                    .body(K1MapOfArraysBad.builder()
                            .value(Collections.singletonMap(
                                    "key",
                                    Json.Default.parseToJsonElement(
                                            "\"AUTHORED-not-an-array\"")))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/k2-object-as-json-string

```java
try {
    client.k2ObjectAsJsonString(
            K2ObjectAsJsonStringRequest.builder()
                    .body(K2ObjectAsJsonString.builder()
                            .value(Value.builder()
                                    .x(1)
                                    .build())
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/r1-array-bare-scalar

```java
try {
    client.r1ArrayBareScalar(
            R1ArrayBareScalarRequest.builder()
                    .body(R1ArrayBareScalar.builder()
                            .value(Arrays.asList(
                                    "AUTHORED-1234"))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/r2-param-array-bare-scalar

```java
try {
    client.r2ParamArrayBareScalar(
            R2ParamArrayBareScalarRequest.builder()
                    .r2Tags(Arrays.asList(
                            "AUTHORED-one-two"))
                    .body(R2ParamArrayBareScalar.builder()
                            .value("AUTHORED-body")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```
