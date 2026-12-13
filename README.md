# Morse Number – React + Vite (LSB audio input)

The interface is preset to display 4.20069 MHz and LSB. It does not tune or control an RF receiver. It decodes audible Morse tones delivered to the phone microphone/audio input.

## Build
- `npm install`
- `npm run build`
- Deploy the contents of `dist/` to Netlify, or connect this repository.
- Netlify build command: `npm run build`
- Publish directory: `dist`

## Audio connection
Use a receiver capable of the desired receive mode and feed its demodulated audio to a compatible iPhone USB-C audio input interface, or use the receiver speaker near the iPhone microphone. HTTPS and microphone permission are required.
