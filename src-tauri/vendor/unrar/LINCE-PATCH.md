# Lince's change to unrar 0.5.8

From crates.io, without its tests, examples and test data. One change, in the
`UCM_CHANGEVOLUMEW` callback of `src/open_archive.rs`.

When unRAR finds the next part of a RAR in parts, it passes that file's name in
a buffer of the name's own length. The crate copied a fixed 2048 characters from
it, reading memory that was not its own. Most of the time nothing happened;
sometimes the program ended with `STATUS_ACCESS_VIOLATION` (0xc0000005). The
name is now read up to its terminator.

Remove this copy once a release after 0.5.8 has the fix:
https://github.com/muja/unrar.rs
