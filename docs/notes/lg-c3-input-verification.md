# Verify HDMI switching on the LG C3

Hardware acceptance for [#132](https://github.com/fveracoechea/homescreen/issues/132) is pending on the OLED77C3PUA, firmware `43.22.04`, webOS `11.2.0`. Do this in an owner-approved test window with Home Chooser set up and Homescreen installed with its launcher permission.

1. Open **Inputs** with one HDMI source powered and another port unplugged. Check that the TV's labels appear, that the occupied and unplugged ports are distinguishable, and that Live TV does not appear in this list.
2. While a row has focus, plug in, unplug, and power-cycle a source. Check that the row updates without reloading. Focus should stay on the same input while it remains listed, or move to the TV input picker if it disappears.
3. Select a plain HDMI input and, if the TV exposes one with a device-specific launch parameter, select that input too. Verify that the TV shows the expected device's actual picture and sound for each selection. Record which inputs and devices worked, whether webOS reported them in use on return, and any refusal, timeout, or mismatched source. Discovery and a successful launch acknowledgement do not establish that the TV switched.
4. Return to Homescreen and check that the list reflects changes made while it was in the background. Try **Open TV input picker** and verify that LG's picker appears. If webOS denies it, verify that the remote's **Input** button still opens LG's picker and record the in-app shortcut as unavailable on this firmware.

The bridge and packaged browser checks exercise simulated replies only.
