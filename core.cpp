#include <iostream>
#include <emscripten/emscripten.h>

extern "C" {
    EMSCRIPTEN_KEEPALIVE
    int add_coordinates(int x, int y) {
        std::cout << "WASM Engine: Processing coordinates..." << std::endl;
        return x + y;
    }
}
