import path from 'path';
import HtmlWebpackPlugin from 'html-webpack-plugin';
import CopyWebpackPlugin from 'copy-webpack-plugin';
// Node が TypeScript をそのまま読むため、型だけの import は type を付けないと実行時に失敗する
import type { Configuration as WebpackConfiguration } from 'webpack';
import type { Configuration as WebpackDevServerConfiguration } from 'webpack-dev-server';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Combine types for devServer support
interface Configuration extends WebpackConfiguration {
  devServer?: WebpackDevServerConfiguration;
}

const isDev = process.argv.includes('--mode')
  ? process.argv[process.argv.indexOf('--mode') + 1] !== 'production'
  : true;

const config: Configuration = {
  mode: isDev ? 'development' : 'production',
  devtool: isDev ? 'source-map' : false,
  // 開発時は変換結果を node_modules/.cache/webpack に残し、2回目以降の起動を速くする
  cache: isDev ? { type: 'filesystem', buildDependencies: { config: [__filename] } } : false,
  entry: './src/index.tsx',
  output: {
    path: path.resolve(__dirname, 'dist'),
    // 本番の配信は *.js を1年間・再確認なしでキャッシュさせるため、内容が変わったら名前も変える
    filename: isDev ? '[name].bundle.js' : '[name].[contenthash].bundle.js',
    chunkFilename: '[name].[contenthash].chunk.js',
    publicPath: '/',
    clean: true,
  },
  resolve: {
    extensions: ['.tsx', '.ts', '.js'],
  },
  module: {
    rules: [
      {
        test: /\.(ts|tsx)$/,
        exclude: /node_modules/,
        use: {
          loader: 'ts-loader',
          options: {
            // ビルドでは型検査を省く（本番はメモリ不足対策、開発は起動時間の短縮）。
            // 型検査は npm run typecheck が担い、CI の専用ジョブと pre-deploy.sh で必ず通る
            transpileOnly: true,
          },
        },
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader'],
      },
      {
        test: /\.(png|jpg|jpeg|gif|svg|mp4|webp)$/,
        type: 'asset/resource',
      },
    ],
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: './public/index.html',
    }),
    new CopyWebpackPlugin({
      patterns: [
        {
          from: path.resolve(__dirname, 'public'),
          to: path.resolve(__dirname, 'dist'),
          globOptions: {
            ignore: ['**/index.html'],
          },
        },
      ],
    }),
  ],
  optimization: {
    splitChunks: {
      chunks: 'all',
      cacheGroups: {
        // three 系は 3D ゲームルートの遅延チャンク専用に分離（メイン初期ロードへの混入防止）
        three: {
          test: /[\\/]node_modules[\\/](three|@react-three|postprocessing)[\\/]/,
          name: 'vendor-three',
          priority: 30,
        },
        react: {
          test: /[\\/]node_modules[\\/](react|react-dom|react-router-dom)[\\/]/,
          name: 'vendor-react',
          priority: 20,
        },
        vendors: {
          test: /[\\/]node_modules[\\/]/,
          name: 'vendors',
          priority: 10,
        },
      },
    },
    runtimeChunk: isDev ? false : 'single',
  },
  performance: {
    maxAssetSize: 400000,
    maxEntrypointSize: 400000,
  },
  devServer: {
    static: {
      directory: path.join(__dirname, 'public'),
    },
    port: 3000,
    open: true,
    hot: true,
    liveReload: false,
    historyApiFallback: true,
    client: {
      overlay: { errors: true, warnings: false },
    },
  },
};

export default config;
