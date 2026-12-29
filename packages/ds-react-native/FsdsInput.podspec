require 'json'
package = JSON.parse(File.read(File.join(__dir__, 'package.json')))

Pod::Spec.new do |spec|
  spec.name = 'FsdsInput'
  spec.version = package.fetch('version')
  spec.summary = package.fetch('description')
  spec.homepage = package.fetch('homepage')
  spec.license = { :type => package.fetch('license'), :file => 'LICENSE' }
  spec.author = package.fetch('author')
  spec.platform = :ios, '15.1'
  spec.source = { :git => package.fetch('repository').fetch('url').delete_prefix('git+'), :tag => spec.version.to_s }
  spec.source_files = 'ios/FsdsIOSInput.m'
  spec.dependency 'React-Core'
end
