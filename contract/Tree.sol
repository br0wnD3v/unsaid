// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// A public tree of locked wishes. Holds no money, has no owner, and can't read anything on it.
contract Tree {
    struct Ribbon { uint64 at; bytes locked; }
    Ribbon[] public ribbons;
    uint256 public constant SIZE = 540;   // every locked wish is the same size, so its length gives nothing away

    error WrongSize();

    function hang(bytes calldata locked) external returns (uint256 number) {
        if (locked.length != SIZE) revert WrongSize();
        ribbons.push(Ribbon(uint64(block.timestamp), locked));
        return ribbons.length;
    }

    function count() external view returns (uint256) { return ribbons.length; }
}
