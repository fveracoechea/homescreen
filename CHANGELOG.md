# Homescreen changes

## Unreleased

- The flake ships a standalone `homescreen` CLI and a NixOS module. Use `doctor` and `inspect` to check a TV, and `plan`, `status`, `apply`, and `restore` to manage a TV Profile. Native writes require explicit authorization for a verified SSH host; export a private Recovery Journal backup before rehearsing recovery.
- On supported webOS TVs, Settings offers installed apps, an ordered list of Home shortcuts, and links to native settings. Inputs can pin and rename HDMI shortcuts. Install and open Home Chooser before installing Homescreen to grant launcher access; HDMI discovery requires Home Chooser API level 2 or newer.
- Adding an HDMI shortcut writes version 4 of the device-local launcher preferences. Back up the saved preferences before upgrading if you may roll back: older releases cannot read version 4. Remove the HDMI shortcuts and restore the backed-up preferences before rolling back.
- Inputs keeps the last HDMI list visible during a refresh or after a discovery error. Switching, pinning, and opening pinned HDMI inputs require a current list.
- Going back from title details in Explore restores focus and scroll to the selected poster, even if it loads late. Using the remote or pointer while waiting keeps focus where you move it.
