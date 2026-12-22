import React from 'react';
import { Image, View, type ImageSourcePropType } from 'react-native';

type Props = {
  source: ImageSourcePropType;
  imageWidth: number;
  imageHeight: number;
  maxWidth: number;
  maxHeight: number;
};

// Pass original image dimensions in pixels and available space in layout units.
export default function PaintingFrame({
  source, imageWidth, imageHeight, maxWidth, maxHeight,
}: Props) {
  const gold = 6, cream = 3;
  const inset = 2 * (gold + cream);
  if (![imageWidth, imageHeight, maxWidth, maxHeight].every(
    n => Number.isFinite(n) && n > 0
  ) || Math.min(maxWidth, maxHeight) <= inset) return null;
  const scale = Math.min((maxWidth - inset) / imageWidth,
                         (maxHeight - inset) / imageHeight);
  return (
    <View style={{
      alignSelf: 'center', width: imageWidth * scale + inset,
      height: imageHeight * scale + inset, borderRadius: 9,
      borderWidth: gold, borderColor: '#FFBA18',
      backgroundColor: '#FFF1CC', padding: cream,
      shadowColor: '#080623', shadowOpacity: 0.4,
      shadowOffset: { width: 0, height: 6 }, shadowRadius: 8, elevation: 6,
    }}>
      <Image source={source} resizeMode="contain"
        style={{width: '100%', height: '100%', borderRadius: 2}} />
    </View>
  );
}
