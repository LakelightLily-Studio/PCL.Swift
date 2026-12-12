//
//  LiquidGlassView.swift
//  PCL.Swift
//
//  导航栏（标题栏）背景的「系统模糊」。
//
//  只用 NSVisualEffectView（.behindWindow）的 macOS 原生材质。
//  设置键与类型名仍沿用 liquidGlass / LiquidGlassView，避免已有配置失效。
//
//  **不掺主题色**：颜色交给系统材质和背景本身，掺了主题色就成了一块纯色板。
//  代价是标题栏需要按这一档切换前景色，白字在浅色模糊上会糊掉。
//
//  **不要把宿主窗口设成 isOpaque = false + backgroundColor = .clear**：
//  整窗透明会让台前调度切回时丢掉稳定的窗口阴影（先闪一下，随后阴影消失）。
//  NSVisualEffectView 的 behindWindow 材质在普通不透明窗口里就能采样窗口背后的画面；
//  macOS 26 的 NSGlassEffectView 反而需要整窗透明，否则会退化成灰板，所以这里不再叠它。
//

import SwiftUI
import AppKit

/// 标题栏的系统模糊背景。
struct LiquidGlassView: View {
    @ObservedObject private var config: LauncherConfigObserver = .shared

    /// 模糊程度 0…1，来自设置 → 个性化 → 标题栏 → 模糊程度。
    private var intensity: Double {
        Double(min(max(LauncherConfig.shared.navigationBarBlur, 0), 100)) / 100
    }

    var body: some View {
        ZStack {
            // 材质档位（见 FrostedBackdrop.material）跟着滑块换，模糊强弱看得见。
            FrostedBackdrop(intensity: intensity)
            // 一层很淡的雾：补材质档位之间的过渡，同时保证最低档也有点底——
            // 否则拖到 0 时标题栏几乎全透，浅色壁纸上的白字会看不清。
            Color(nsColor: .windowBackgroundColor)
                .opacity(0.10 + 0.14 * intensity)
        }
        .allowsHitTesting(false)
    }
}

/// 磨砂模糊层：macOS 原生的标题栏材质，窗口背后的画面会在这里被糊掉。
private struct FrostedBackdrop: NSViewRepresentable {
    let intensity: Double

    /// 材质没有半径可调，只能按档位换：越往下越糊、底色越不透明。
    private var material: NSVisualEffectView.Material {
        switch intensity {
        case ..<0.34: .underPageBackground
        case ..<0.67: .underWindowBackground
        default: .headerView
        }
    }

    func makeNSView(context: Context) -> NSView {
        let view: NSVisualEffectView = .init()
        view.blendingMode = .behindWindow
        view.state = .active
        view.material = material
        return view
    }

    func updateNSView(_ nsView: NSView, context: Context) {
        guard let view = nsView as? NSVisualEffectView, view.material != material else { return }
        view.material = material
    }
}
