## POST /case/c6-type-array-null-ok

```java
try {
    client.c6TypeArrayNullOk(
            C6TypeArrayNullOkRequest.builder()
                    .body(C6TypeArrayNullOk.builder()
                            .value(null)
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/c7-type-array-string-ok

```java
try {
    client.c7TypeArrayStringOk(
            C7TypeArrayStringOkRequest.builder()
                    .body(C7TypeArrayStringOk.builder()
                            .value("AUTHORED-31-string")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/d8-type-array-wrong-member

```java
try {
    client.d8TypeArrayWrongMember(
            D8TypeArrayWrongMemberRequest.builder()
                    .body(D8TypeArrayWrongMember.builder()
                            .value("42")
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```

## POST /case/r3-array-bare-scalar-31

```java
try {
    client.r3ArrayBareScalar31(
            R3ArrayBareScalar31Request.builder()
                    .body(R3ArrayBareScalar31.builder()
                            .value(Arrays.asList(
                                    "AUTHORED-1234"))
                            .build())
                    .build());
} catch (RawErrorException e) {
    RawError error = e.getError();
    // TODO: Handle 'error' of type RawError
}
```
