// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {Tree} from "./Tree.sol";

interface Vm { function warp(uint256) external; function expectRevert(bytes4) external; }

/// Plain asserts, so there is nothing to install.
contract TreeTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    Tree tree = new Tree();

    function test_hangs_dates_and_keeps_a_ribbon() public {
        vm.warp(1_800_000_000);
        bytes memory wish = new bytes(540); wish[0] = 0x11; wish[539] = 0x22;
        assert(tree.hang(wish) == 1 && tree.count() == 1);
        (uint64 at, bytes memory got) = tree.ribbons(0);
        assert(at == 1_800_000_000 && keccak256(got) == keccak256(wish));
        assert(tree.hang(wish) == 2);
    }
    function test_refuses_any_other_size() public { vm.expectRevert(Tree.WrongSize.selector); tree.hang(new bytes(539)); vm.expectRevert(Tree.WrongSize.selector); tree.hang(""); }
}
