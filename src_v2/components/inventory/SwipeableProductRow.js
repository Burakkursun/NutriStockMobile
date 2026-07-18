import React, { useRef } from 'react';
import { View, Text, Animated } from 'react-native';
import { Swipeable, RectButton } from 'react-native-gesture-handler';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import ProductCard from './ProductCard';

/**
 * Wraps a ProductCard in a Swipeable so the user can quickly adjust stock:
 *
 *   ← swipe LEFT  → reveals "+1" action  (additive)
 *   → swipe RIGHT → reveals "-1" action  (subtractive)
 *
 * Why the colors flip vs. what people expect: traditional iOS pattern uses
 * RIGHT swipe (action appears on left) for primary positive action. We went
 * with green-on-left (-) because we mirror the inventory metaphor: pulling
 * stock off the shelf moves left in our mental model. Tweak if you disagree.
 */
export default function SwipeableProductRow({ product, onPress, onLongPress, onAdjust }) {
  const ref = useRef(null);

  // Right side action (revealed by left swipe) → +1
  const renderRightActions = (progress) => {
    const scale = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [0.7, 1],
      extrapolate: 'clamp',
    });
    return (
      <View className="justify-center" style={{ width: 84, paddingRight: 20 }}>
        <RectButton
          onPress={() => {
            onAdjust?.(product, +1);
            ref.current?.close();
          }}
          style={{ flex: 1, borderRadius: 16, marginVertical: 6 }}
        >
          <View className="flex-1 bg-success rounded-2xl items-center justify-center">
            <Animated.View style={{ transform: [{ scale }] }} className="items-center">
              <MaterialCommunityIcons name="plus-thick" size={22} color="#fff" />
              <Text className="text-white text-[11px] font-bold mt-0.5">+1</Text>
            </Animated.View>
          </View>
        </RectButton>
      </View>
    );
  };

  // Left side action (revealed by right swipe) → -1
  const renderLeftActions = (progress) => {
    const scale = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [0.7, 1],
      extrapolate: 'clamp',
    });
    return (
      <View className="justify-center" style={{ width: 84, paddingLeft: 20 }}>
        <RectButton
          onPress={() => {
            onAdjust?.(product, -1);
            ref.current?.close();
          }}
          style={{ flex: 1, borderRadius: 16, marginVertical: 6 }}
        >
          <View className="flex-1 bg-danger rounded-2xl items-center justify-center">
            <Animated.View style={{ transform: [{ scale }] }} className="items-center">
              <MaterialCommunityIcons name="minus-thick" size={22} color="#fff" />
              <Text className="text-white text-[11px] font-bold mt-0.5">-1</Text>
            </Animated.View>
          </View>
        </RectButton>
      </View>
    );
  };

  return (
    <Swipeable
      ref={ref}
      renderRightActions={renderRightActions}
      renderLeftActions={renderLeftActions}
      friction={2}
      overshootFriction={8}
      leftThreshold={40}
      rightThreshold={40}
    >
      <ProductCard
        product={product}
        onPress={onPress}
        onLongPress={onLongPress}
      />
    </Swipeable>
  );
}
