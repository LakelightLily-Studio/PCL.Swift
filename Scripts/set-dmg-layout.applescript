tell application "Finder"
    set theDisk to disk "PCL.Swift"
    open theDisk
    delay 1.5
    tell container window of theDisk
        set current view to icon view
        set toolbar visible to false
        set statusbar visible to false
        set bounds to {200, 200, 905, 704}
    end tell
    tell icon view options of container window of theDisk
        set arrangement to not arranged
        set icon size to 64
        set text size to 16
        set background picture to file ".background:background@2x.png" of theDisk
    end tell
    set position of item "PCL.Swift.app" of theDisk to {160, 196}
    set position of item "将左边的 App 拖至此处" of theDisk to {513, 196}
    delay 1.5
    close container window of theDisk
    update theDisk without registering applications
end tell
